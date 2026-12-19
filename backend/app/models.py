import enum
import uuid
from datetime import datetime

from sqlalchemy import Column, String, DateTime, Enum, Integer, JSON, Text, Uuid

from app.database import Base


class DocumentType(str, enum.Enum):
    DEKLARATSIYA = "DEKLARATSIYA"
    INVOICE = "INVOICE"
    PACKING_LIST = "PACKING_LIST"
    CMR = "CMR"
    GENERIC = "GENERIC"          # Har qanday hujjat — universal extractor
    UNKNOWN = "UNKNOWN"


class DocumentStatus(str, enum.Enum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class Document(Base):
    __tablename__ = "documents"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id = Column(String, unique=True, index=True, nullable=False)

    document_type = Column(Enum(DocumentType), default=DocumentType.UNKNOWN, nullable=False)
    status = Column(Enum(DocumentStatus), default=DocumentStatus.PENDING, nullable=False)

    # Multi-file/multi-page support
    # file_paths: ["2026/06/abc.jpg", "2026/06/def.jpg", ...] — barcha asl fayllar
    # mime_types parallel array: ["image/jpeg", "image/jpeg", ...]
    # original_filenames parallel array: ["page1.jpg", "page2.jpg", ...]
    # total_pages: PDF sahifalari + JPG'lar yig'indisi
    file_paths = Column(JSON, nullable=False)
    mime_types = Column(JSON, nullable=False)
    original_filenames = Column(JSON, nullable=False)
    total_size_bytes = Column(Integer, nullable=False)
    total_pages = Column(Integer, nullable=False, default=1)
    pages_processed = Column(Integer, nullable=False, default=0)

    # Extracted data
    # extracted_data — yakuniy MERGED JSON (frontend uchun)
    # extracted_pages — har sahifa AI javobi (audit/debug uchun)
    extracted_data = Column(JSON, nullable=True)
    extracted_pages = Column(JSON, nullable=True)  # list[{page_number, data, processing_ms, tokens}]

    # Metadata
    error_message = Column(Text, nullable=True)
    ai_model_used = Column(String, nullable=True)
    processing_ms = Column(Integer, nullable=True)
    tokens_used = Column(Integer, nullable=True)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    processed_at = Column(DateTime, nullable=True)
