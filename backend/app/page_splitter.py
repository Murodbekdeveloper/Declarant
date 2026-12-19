"""
Bir nechta yuklangan fayl (PDF + JPG aralash) — bitta "sahifalar oqimi"ga aylantirish.

Misol:
  Input:  [contract.pdf (3 sahifa), photo1.jpg, photo2.jpg]
  Output: [
    {"page_index": 1, "source_file": "contract.pdf", "source_page": 1, "image_bytes": ...},
    {"page_index": 2, "source_file": "contract.pdf", "source_page": 2, "image_bytes": ...},
    {"page_index": 3, "source_file": "contract.pdf", "source_page": 3, "image_bytes": ...},
    {"page_index": 4, "source_file": "photo1.jpg",  "source_page": 1, "image_bytes": ...},
    {"page_index": 5, "source_file": "photo2.jpg",  "source_page": 1, "image_bytes": ...},
  ]
"""

import io
import logging
from dataclasses import dataclass
from typing import Iterable

import pypdfium2 as pdfium
from PIL import Image

from app.config import settings
from app import storage

logger = logging.getLogger(__name__)


class SplitError(Exception):
    pass


@dataclass
class PageImage:
    """Bitta tahlil qilinadigan sahifa (PIL Image + metadata)."""
    page_index: int          # Umumiy tartib (1-based) — 6 sahifa bo'lsa 1..6
    source_file: str         # original filename (audit uchun)
    source_page: int         # source faylda nechinchi sahifa
    image: Image.Image       # PIL Image (RGB)


def _is_pdf_bytes(file_bytes: bytes, mime_type: str | None = None) -> bool:
    if file_bytes[:4] == b"%PDF":
        return True
    if mime_type and "pdf" in mime_type.lower():
        return True
    return False


def _pdf_to_images(pdf_bytes: bytes, max_pages: int | None = None) -> list[Image.Image]:
    try:
        pdf = pdfium.PdfDocument(pdf_bytes)
    except Exception as e:
        raise SplitError(f"PDF ochilmadi: {e}")

    limit = min(len(pdf), max_pages or settings.max_pdf_pages)
    if len(pdf) > limit:
        logger.warning("PDF %d sahifa — birinchi %d olinadi", len(pdf), limit)

    scale = settings.pdf_render_dpi / 72.0
    images = []
    try:
        for i in range(limit):
            page = pdf[i]
            img = page.render(scale=scale).to_pil()
            if img.mode != "RGB":
                img = img.convert("RGB")
            images.append(img)
    finally:
        pdf.close()

    if not images:
        raise SplitError("PDF'da sahifalar o'qilmadi")
    return images


def _image_bytes_to_pil(file_bytes: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(file_bytes))
        img.load()
        if img.mode != "RGB":
            img = img.convert("RGB")
        return img
    except Exception as e:
        raise SplitError(f"Rasm yuklanmadi: {e}")


def split_documents(file_records: Iterable[dict]) -> list[PageImage]:
    """
    file_records: [
      { "rel_path": "2026/06/abc.pdf", "mime_type": "application/pdf", "original_filename": "doc.pdf" },
      { "rel_path": "2026/06/def.jpg", "mime_type": "image/jpeg",      "original_filename": "p1.jpg"  },
    ]

    Returns: list[PageImage] — global tartiblangan
    """
    pages: list[PageImage] = []
    page_index = 0

    for rec in file_records:
        file_bytes = storage.read_file_bytes(rec["rel_path"])
        original_filename = rec.get("original_filename", rec["rel_path"])

        if _is_pdf_bytes(file_bytes, rec.get("mime_type")):
            # PDF → bir nechta sahifa
            pil_images = _pdf_to_images(file_bytes)
            for src_page, pil in enumerate(pil_images, start=1):
                page_index += 1
                pages.append(PageImage(
                    page_index=page_index,
                    source_file=original_filename,
                    source_page=src_page,
                    image=pil,
                ))
        else:
            # Image → 1 ta sahifa
            pil = _image_bytes_to_pil(file_bytes)
            page_index += 1
            pages.append(PageImage(
                page_index=page_index,
                source_file=original_filename,
                source_page=1,
                image=pil,
            ))

    if not pages:
        raise SplitError("Hech qanday sahifa olinmadi")
    return pages
