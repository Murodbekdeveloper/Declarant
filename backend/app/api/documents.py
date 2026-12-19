"""
GET /api/documents — barchasi
GET /api/documents/{document_id} — bittasi
GET /api/documents/by-job/{job_id} — job_id bilan
DELETE /api/documents/{document_id} — o'chirish
"""

import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app import storage
from app.database import get_db
from app.models import Document, DocumentStatus, DocumentType
from app.schemas import DocumentResponse, DocumentListItem

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.get("/", response_model=list[DocumentListItem])
def list_documents(
    skip: int = 0,
    limit: int = Query(50, le=200),
    status: DocumentStatus | None = None,
    document_type: DocumentType | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(Document)
    if status:
        q = q.filter(Document.status == status)
    if document_type:
        q = q.filter(Document.document_type == document_type)
    items = q.order_by(Document.created_at.desc()).offset(skip).limit(limit).all()
    return items


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(document_id: UUID, db: Session = Depends(get_db)):
    doc = db.query(Document).get(document_id)
    if not doc:
        raise HTTPException(404, "Hujjat topilmadi")
    return doc


@router.get("/by-job/{job_id}", response_model=DocumentResponse)
def get_document_by_job(job_id: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.job_id == job_id).first()
    if not doc:
        raise HTTPException(404, "Job topilmadi")
    return doc


@router.delete("/{document_id}", status_code=204)
def delete_document(document_id: UUID, db: Session = Depends(get_db)):
    doc = db.query(Document).get(document_id)
    if not doc:
        raise HTTPException(404, "Hujjat topilmadi")
    try:
        storage.delete_file(doc.file_path)
    except Exception as e:
        logger.warning("File delete failed: %s", e)
    db.delete(doc)
    db.commit()
