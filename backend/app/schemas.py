from datetime import datetime
from typing import Any, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models import DocumentType, DocumentStatus


# ===== Request =====

class UploadResponse(BaseModel):
    job_id: str
    document_id: UUID
    websocket_url: str
    status: DocumentStatus
    total_pages: int


# ===== Response =====

class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: str
    document_type: DocumentType
    status: DocumentStatus
    original_filenames: list[str]
    file_paths: list[str]
    mime_types: list[str]
    total_size_bytes: int
    total_pages: int
    pages_processed: int
    extracted_data: Optional[dict[str, Any]] = None
    extracted_pages: Optional[list[dict[str, Any]]] = None
    error_message: Optional[str] = None
    ai_model_used: Optional[str] = None
    processing_ms: Optional[int] = None
    tokens_used: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    processed_at: Optional[datetime] = None


class DocumentListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: str
    document_type: DocumentType
    status: DocumentStatus
    total_pages: int
    pages_processed: int
    original_filenames: list[str]
    created_at: datetime


# ===== WebSocket events =====

class WSEvent(BaseModel):
    """WebSocket orqali yuboriladigan event."""
    type: str
    # Eventlar:
    # STATUS_UPDATE / PROGRESS — umumiy holat
    # DOCUMENT_STARTED / DOCUMENT_COMPLETED — bir hujjat boshlandi/tugadi
    # PAGE_STARTED / PAGE_COMPLETED / PAGE_FAILED — hujjat ichidagi sahifa
    # MERGING — sahifa natijalari birlashtirilmoqda
    # COMPLETED — hammasi tugadi (data ichida documents[])
    # FAILED — umumiy xato
    job_id: str
    status: Optional[DocumentStatus] = None
    progress_percent: Optional[int] = None

    # Hujjat darajasi
    document_index: Optional[int] = None      # Joriy hujjat (1-based)
    total_documents: Optional[int] = None     # Jami hujjat
    document_type: Optional[str] = None       # Joriy hujjat turi
    source_file: Optional[str] = None         # Asl fayl nomi

    # Sahifa darajasi
    page_number: Optional[int] = None         # Joriy hujjat ichidagi sahifa
    total_pages: Optional[int] = None         # Joriy hujjat sahifalari

    message: Optional[str] = None
    data: Optional[dict[str, Any]] = None
    error: Optional[str] = None
