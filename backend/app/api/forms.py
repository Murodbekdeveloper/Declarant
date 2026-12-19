"""
Form mapping endpointlar.

GET  /api/form-schema/{form_name}    — frontend uchun forma ta'rifi
POST /api/forms/map-existing/{job_id}?form={name}  — mavjud job natijasidan mapping
GET  /api/forms/                     — barcha mavjud formalar ro'yxati
"""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import mapping_engine
from app.database import get_db
from app.form_schemas import get_form_schema, get_all_form_names
from app.models import Document, DocumentStatus

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["forms"])


@router.get("/forms")
def list_forms():
    """Barcha mavjud forma turlari (frontend uchun)."""
    forms = []
    for name in get_all_form_names():
        schema = get_form_schema(name)
        forms.append({
            "name": name,
            "label": schema.get("label", name),
            "step_count": len(schema.get("steps", [])),
        })
    return {"forms": forms}


@router.get("/form-schema/{form_name}")
def get_schema(form_name: str):
    """
    Forma schema'ni qaytaradi — frontend o'zi formani build qilishi mumkin
    (yoki shu yerdagi field key'larini bilib avtomatik to'ldirishi).
    """
    try:
        return get_form_schema(form_name)
    except ValueError as e:
        raise HTTPException(404, str(e))


@router.post("/forms/map-existing/{job_id}")
def map_existing_job_to_form(
    job_id: str,
    form: str = "declaration_create",
    db: Session = Depends(get_db),
):
    """
    Allaqachon tahlil qilingan job natijasidan forma mapping.
    Job COMPLETED bo'lishi kerak.
    """
    doc = db.query(Document).filter(Document.job_id == job_id).first()
    if not doc:
        raise HTTPException(404, f"Job topilmadi: {job_id}")

    if doc.status != DocumentStatus.COMPLETED:
        raise HTTPException(400, f"Job hali tugamagan: status={doc.status.value}")

    ed = doc.extracted_data or {}
    documents = ed.get("documents", [])
    if not documents:
        raise HTTPException(400, "Hujjatlar yo'q")

    # ASL rasmlar — 100% aniqlik uchun mapping'ga ham yuboriladi
    source_files = []
    for path, mime, name in zip(doc.file_paths, doc.mime_types, doc.original_filenames):
        source_files.append({"rel_path": path, "mime_type": mime, "original_filename": name})

    try:
        result = mapping_engine.map_documents_to_form(
            documents, form_name=form, source_files=source_files,
        )
    except mapping_engine.MappingError as e:
        raise HTTPException(500, str(e))

    return {
        "job_id": job_id,
        "form_name": form,
        "mapping": result,
    }
