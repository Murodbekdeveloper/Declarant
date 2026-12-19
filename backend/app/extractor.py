"""
Multi-document Orchestrator.

Strategiya:
  Foydalanuvchi N ta fayl yuklaydi.
  HAR FAYL ALOHIDA HUJJAT deb hisoblanadi.
  Bitta PDF (ko'p sahifali) ham — bitta hujjat.

  Har hujjat uchun:
    1. PDF bo'lsa — sahifalarga ajratish
    2. Hujjat turini aniqlash (1-sahifa rasmidan)
    3. Har sahifa — alohida Gemini call (page-by-page)
    4. Sahifa natijalarini merge qilish (smart merger)
    5. Yagona hujjat JSON

  Yakuniy javob:
    {
      "documents": [
        { source_file, document_type, page_count, extracted_data, ... },
        ...
      ],
      "summary": { total_documents, total_pages, total_ms, total_tokens }
    }
"""

import asyncio
import logging
import time
from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from app import gemini_service, merger
from app.config import settings
from app.models import Document, DocumentStatus, DocumentType
from app.page_splitter import split_documents, PageImage
from app.schemas import WSEvent
from app.websocket_manager import manager

# Nechta sahifa bir vaqtda (parallel) Gemini'ga yuborilsin.
# Pullik Tier 1 kalit yuqori RPM (~1000+) ko'taradi — barcha sahifani (max 20)
# BITTA parallel to'lqinda yuboradi, ya'ni umumiy vaqt = eng sekin bitta chaqiruv.
# Eslatma: bir nechta kalit ishlatilsa, genai global config poyga (race) bo'lishi mumkin —
# bitta kalit bilan xavfsiz.
EXTRACT_CONCURRENCY = 20

logger = logging.getLogger(__name__)


async def process_document(
    db_factory,
    job_id: str,
    document_id,
    doc_type_hint: Optional[DocumentType] = None,
):
    """Background task — har faylni alohida hujjat sifatida tahlil qilish."""
    db: Session = db_factory()
    try:
        doc = db.query(Document).get(document_id)
        if not doc:
            logger.error("Document %s not found", document_id)
            return

        total_start_ms = time.time() * 1000

        # 1. STATUS: PROCESSING
        doc.status = DocumentStatus.PROCESSING
        db.commit()

        total_files = len(doc.file_paths)
        await manager.send(job_id, WSEvent(
            type="STATUS_UPDATE",
            job_id=job_id,
            status=DocumentStatus.PROCESSING,
            progress_percent=2,
            total_documents=total_files,
            message=f"{total_files} ta fayl tahlilga tayyorlanmoqda...",
        ))

        # 2. Har fayl uchun alohida hujjat tahlili
        documents_results: list[dict] = []
        all_pages_processed = 0
        total_tokens_grand = 0

        # ---- PRE-PASS: barcha fayllarni sahifaga bo'lib, BARCHA sahifalarni
        # PARALLEL (concurrency bilan) Gemini'ga yuboramiz. Natija keshlanadi,
        # quyidagi asosiy sikl esa faqat keshdan o'qib WS/DB/merge qiladi. ----
        # Tur: foydalanuvchi bermagan bo'lsa GENERIC (universal — hammasini o'qiydi).
        if doc_type_hint and doc_type_hint != DocumentType.UNKNOWN:
            resolved_doc_type = doc_type_hint
        else:
            resolved_doc_type = DocumentType.GENERIC

        file_pages: dict[int, list] = {}      # file_idx -> pages (yoki split xatosi bo'lsa yo'q)
        file_split_error: dict[int, str] = {}
        for fi, (path, mime, name) in enumerate(
            zip(doc.file_paths, doc.mime_types, doc.original_filenames), start=1,
        ):
            try:
                file_pages[fi] = split_documents([{
                    "rel_path": path, "mime_type": mime, "original_filename": name,
                }])
            except Exception as e:
                logger.error("Split xato (%s): %s", name, e)
                file_split_error[fi] = str(e)

        # Concurrent extraction — har (file_idx, page_index) uchun bir marta
        extract_cache: dict[tuple[int, int], tuple[Optional[dict], int]] = {}
        _sem = asyncio.Semaphore(EXTRACT_CONCURRENCY)

        async def _extract_one(fi: int, fname: str, page, n_pages: int):
            async with _sem:
                for attempt in (1, 2):
                    try:
                        data, tokens_used, _ = await asyncio.to_thread(
                            gemini_service.extract_page,
                            image=page.image,
                            doc_type=resolved_doc_type,
                            page_index=page.page_index,
                            total_pages=n_pages,
                            source_file=fname,
                            source_page=page.source_page,
                        )
                        extract_cache[(fi, page.page_index)] = (data, tokens_used)
                        return
                    except Exception as e:
                        if attempt == 1:
                            logger.warning("Sahifa %d xato (%s), retry: %s", page.page_index, fname, e)
                            continue
                        logger.warning("Sahifa %d yakuniy xato (%s): %s", page.page_index, fname, e)
                        extract_cache[(fi, page.page_index)] = (None, 0)

        _tasks = []
        for fi, (path, mime, name) in enumerate(
            zip(doc.file_paths, doc.mime_types, doc.original_filenames), start=1,
        ):
            for page in file_pages.get(fi, []):
                _tasks.append(_extract_one(fi, name, page, len(file_pages[fi])))
        logger.info("Parallel extraction: %d sahifa, concurrency=%d", len(_tasks), EXTRACT_CONCURRENCY)
        if _tasks:
            await asyncio.gather(*_tasks)

        for file_idx, (path, mime, name) in enumerate(
            zip(doc.file_paths, doc.mime_types, doc.original_filenames),
            start=1,
        ):
            doc_progress_base = int((file_idx - 1) / total_files * 95)
            doc_progress_top = int(file_idx / total_files * 95)

            await manager.send(job_id, WSEvent(
                type="DOCUMENT_STARTED",
                job_id=job_id,
                progress_percent=doc_progress_base,
                document_index=file_idx,
                total_documents=total_files,
                source_file=name,
                message=f"Hujjat {file_idx}/{total_files}: {name} — boshlanmoqda...",
            ))

            # Pre-pass'da split qilingan — keshdan olamiz
            if file_idx in file_split_error:
                documents_results.append({
                    "document_index": file_idx,
                    "source_file": name,
                    "document_type": "UNKNOWN",
                    "page_count": 0,
                    "status": "FAILED",
                    "error": f"Faylni sahifaga bo'lishda xato: {file_split_error[file_idx]}",
                    "extracted_data": None,
                })
                continue

            pages: list[PageImage] = file_pages.get(file_idx, [])
            total_pages = len(pages)
            doc_type_for_this = resolved_doc_type

            await manager.send(job_id, WSEvent(
                type="PROGRESS",
                job_id=job_id,
                progress_percent=doc_progress_base + 4,
                document_index=file_idx,
                total_documents=total_files,
                document_type=doc_type_for_this.value,
                source_file=name,
                total_pages=total_pages,
                message=f"Hujjat {file_idx} ({doc_type_for_this.value}): {total_pages} sahifa tahlil qilinadi...",
            ))

            # 2b. Sequential page-by-page
            per_page_results: list[dict] = []
            doc_tokens = 0
            doc_start_ms = time.time() * 1000

            for page in pages:
                page_progress = doc_progress_base + 4 + int(
                    (page.page_index - 1) / total_pages * (doc_progress_top - doc_progress_base - 4)
                )

                await manager.send(job_id, WSEvent(
                    type="PAGE_STARTED",
                    job_id=job_id,
                    progress_percent=page_progress,
                    document_index=file_idx,
                    total_documents=total_files,
                    source_file=name,
                    page_number=page.page_index,
                    total_pages=total_pages,
                    message=f"Hujjat {file_idx} ({doc_type_for_this.value}) — sahifa {page.page_index}/{total_pages}...",
                ))

                # Pre-pass'da parallel ekstrakt qilingan — keshdan olamiz
                data, tokens_used = extract_cache.get((file_idx, page.page_index), (None, 0))
                page_error = "extraction muvaffaqiyatsiz" if data is None else None

                if data is None:
                    await manager.send(job_id, WSEvent(
                        type="PAGE_FAILED",
                        job_id=job_id,
                        document_index=file_idx,
                        total_documents=total_files,
                        page_number=page.page_index,
                        total_pages=total_pages,
                        message=f"Sahifa {page.page_index} muvaffaqiyatsiz: {page_error}",
                    ))
                    per_page_results.append({})
                    continue

                per_page_results.append(data)
                doc_tokens += tokens_used
                all_pages_processed += 1
                doc.pages_processed = all_pages_processed
                db.commit()

                await manager.send(job_id, WSEvent(
                    type="PAGE_COMPLETED",
                    job_id=job_id,
                    progress_percent=page_progress + max(1, int((doc_progress_top - doc_progress_base - 4) / total_pages)),
                    document_index=file_idx,
                    total_documents=total_files,
                    source_file=name,
                    page_number=page.page_index,
                    total_pages=total_pages,
                    message=f"Hujjat {file_idx} — sahifa {page.page_index}/{total_pages} tugadi",
                ))

            # 2c. Merge — bir hujjat sahifalari
            merged_for_doc = merger.merge_pages(per_page_results, doc_type_for_this)
            doc_elapsed = int((time.time() * 1000) - doc_start_ms)
            total_tokens_grand += doc_tokens

            documents_results.append({
                "document_index": file_idx,
                "source_file": name,
                "document_type": doc_type_for_this.value,
                "page_count": total_pages,
                "status": "COMPLETED" if any(per_page_results) else "FAILED",
                "processing_ms": doc_elapsed,
                "tokens_used": doc_tokens,
                "extracted_data": merged_for_doc,
            })

            await manager.send(job_id, WSEvent(
                type="DOCUMENT_COMPLETED",
                job_id=job_id,
                progress_percent=doc_progress_top,
                document_index=file_idx,
                total_documents=total_files,
                document_type=doc_type_for_this.value,
                source_file=name,
                message=f"Hujjat {file_idx}/{total_files} ({doc_type_for_this.value}) tugadi: {total_pages} sahifa, {doc_elapsed}ms",
            ))

        # 3. Save final result
        total_elapsed = int((time.time() * 1000) - total_start_ms)
        summary = {
            "total_documents": total_files,
            "total_pages": all_pages_processed,
            "total_processing_ms": total_elapsed,
            "total_tokens": total_tokens_grand,
            "successful_documents": sum(1 for d in documents_results if d.get("status") == "COMPLETED"),
            "failed_documents": sum(1 for d in documents_results if d.get("status") == "FAILED"),
        }

        doc.extracted_data = {
            "documents": documents_results,
            "summary": summary,
        }
        doc.extracted_pages = [
            {"document_index": d["document_index"], "source_file": d["source_file"],
             "document_type": d["document_type"], "status": d["status"]}
            for d in documents_results
        ]
        doc.status = DocumentStatus.COMPLETED
        doc.processed_at = datetime.utcnow()
        doc.ai_model_used = settings.gemini_model
        doc.processing_ms = total_elapsed
        doc.tokens_used = total_tokens_grand
        doc.total_pages = all_pages_processed
        db.commit()
        db.refresh(doc)

        # 4. COMPLETED event
        await manager.send(job_id, WSEvent(
            type="COMPLETED",
            job_id=job_id,
            status=DocumentStatus.COMPLETED,
            progress_percent=100,
            total_documents=total_files,
            message=f"Tugadi! {total_files} ta hujjat, {all_pages_processed} sahifa, {total_elapsed}ms",
            data={
                "document_id": str(doc.id),
                "documents": documents_results,
                "summary": summary,
            },
        ))

    except Exception as e:
        logger.exception("Process failed: %s", e)
        await manager.send(job_id, WSEvent(
            type="FAILED",
            job_id=job_id,
            status=DocumentStatus.FAILED,
            error=str(e),
        ))
    finally:
        db.close()
