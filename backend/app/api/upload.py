"""
POST /api/upload — bir nechta fayl yuklash + processing boshlash.
Returns: job_id + websocket_url + total_pages
"""

import logging
import uuid
from typing import Optional

from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session

from app import storage
from app.database import get_db, SessionLocal
from app.extractor import process_document
from app.models import Document, DocumentStatus, DocumentType
from app.schemas import UploadResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["upload"])


@router.post("/upload", response_model=UploadResponse)
async def upload_document(
    background: BackgroundTasks,
    files: list[UploadFile] = File(..., description="Bir yoki bir nechta fayl (JPG, PNG, PDF)"),
    document_type: Optional[str] = Form(None, description="DEKLARATSIYA | INVOICE | PACKING_LIST | CMR"),
    db: Session = Depends(get_db),
):
    """
    Bir nechta fayl yuklash:
      - 6 ta JPG (har bir 1 sahifa) → 6 ta sahifa
      - 1 ta PDF (3 sahifa) → 3 ta sahifa
      - Aralash: 2 PDF + 3 JPG → barchasi birlashtiriladi (PDF'lar split bo'lib)

    Frontend bir vaqtda istalgan kombinatsiya yuborishi mumkin —
    backend o'zi sahifalarga ajratib alohida tahlil qiladi.
    """
    if not files:
        raise HTTPException(400, "Hech qanday fayl yuklanmadi")

    if len(files) > 20:
        raise HTTPException(400, f"Juda ko'p fayl: {len(files)} > 20")

    # Validate types
    file_paths: list[str] = []
    mime_types: list[str] = []
    original_filenames: list[str] = []
    total_size = 0

    try:
        for file in files:
            if not file.filename:
                raise HTTPException(400, "Fayl nomi bo'sh")

            if not file.content_type or not file.content_type.startswith(("image/", "application/pdf")):
                raise HTTPException(400, f"Qo'llab-quvvatlanmaydigan format: {file.filename} ({file.content_type})")

            rel_path, size = await storage.save_upload(file.file, file.filename)
            file_paths.append(rel_path)
            mime_types.append(file.content_type)
            original_filenames.append(file.filename)
            total_size += size

    except storage.StorageError as e:
        # Yuklangan fayllarni tozalash
        storage.delete_files(file_paths)
        raise HTTPException(400, str(e))

    # Type hint parse
    doc_type_hint = DocumentType.UNKNOWN
    if document_type:
        try:
            doc_type_hint = DocumentType(document_type.upper())
        except ValueError:
            storage.delete_files(file_paths)
            raise HTTPException(400, f"Noma'lum hujjat turi: {document_type}")

    # Create DB record
    job_id = uuid.uuid4().hex
    doc = Document(
        job_id=job_id,
        document_type=doc_type_hint,
        status=DocumentStatus.PENDING,
        file_paths=file_paths,
        mime_types=mime_types,
        original_filenames=original_filenames,
        total_size_bytes=total_size,
        total_pages=len(file_paths),  # Boshlang'ich — PDF split'dan keyin yangilanadi
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # Schedule background processing
    background.add_task(process_document, SessionLocal, job_id, doc.id, doc_type_hint)

    logger.info("Upload: job=%s files=%d size=%dKB type=%s",
                job_id, len(files), total_size // 1024, doc_type_hint.value)

    return UploadResponse(
        job_id=job_id,
        document_id=doc.id,
        websocket_url=f"/ws/process/{job_id}",
        status=DocumentStatus.PENDING,
        total_pages=len(file_paths),
    )
