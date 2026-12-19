"""
Bojxona — Hujjat tahlili AI backend.

Frontend:
  1. POST /api/upload (multipart: file, optional document_type) → {job_id, websocket_url}
  2. WebSocket /ws/process/{job_id} ga ulanadi
  3. Eventlarni oladi: STATUS_UPDATE → PROGRESS → COMPLETED (data ichida) | FAILED
"""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import upload, documents, ws, forms, telegram
from app.config import settings
from app.database import init_db
from app.prompts import get_supported_languages

logging.basicConfig(
    level=logging.DEBUG if settings.app_debug else logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("bojxona")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Bojxona backend ishga tushmoqda...")
    try:
        init_db()
        logger.info("DB jadvallar tayyor")
    except Exception as e:
        logger.error("DB init xato: %s", e)
        raise
    yield
    logger.info("Bojxona backend to'xtatildi")


app = FastAPI(
    title="Bojxona — Hujjat tahlili AI",
    version="1.0.0",
    description="Bojxona hujjatlarini Gemini Vision orqali avtomatik tahlil qilish backend'i.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)
app.include_router(documents.router)
app.include_router(ws.router)
app.include_router(forms.router)
app.include_router(telegram.router)

# Static files (demo UI)
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def root():
    """Demo UI sahifasi."""
    index = STATIC_DIR / "index.html"
    if index.exists():
        return FileResponse(index)
    return {
        "name": "Bojxona Backend",
        "version": "1.0.0",
        "docs": "/docs",
        "endpoints": {
            "upload": "POST /api/upload",
            "list": "GET /api/documents",
            "by_id": "GET /api/documents/{document_id}",
            "by_job": "GET /api/documents/by-job/{job_id}",
            "delete": "DELETE /api/documents/{document_id}",
            "websocket": "WS /ws/process/{job_id}",
        },
    }


@app.get("/api/info")
def info():
    """API info (eski / endpoint o'rniga)."""
    return {
        "name": "Bojxona Backend",
        "version": "1.0.0",
        "docs": "/docs",
        "demo_ui": "/",
    }


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/gemini-status")
def gemini_status():
    """API keylar holatini ko'rsatish (debug/monitoring uchun)."""
    from app.gemini_client import get_client
    try:
        return get_client().status()
    except Exception as e:
        return {"error": str(e)}


@app.get("/api/supported-languages")
def supported_languages():
    """Qo'llab-quvvatlanadigan tillar ro'yxati (frontend uchun)."""
    return {"languages": get_supported_languages()}


@app.get("/api/document-types")
def document_types():
    """Hujjat turlari ro'yxati."""
    from app.models import DocumentType
    return {
        "types": [
            {"code": "DEKLARATSIYA", "name": "Bojxona deklaratsiyasi (GTD/T1/EX1)"},
            {"code": "INVOICE", "name": "Schyot-faktura / Invoice"},
            {"code": "PACKING_LIST", "name": "Packing List / Joylash ro'yxati"},
            {"code": "CMR", "name": "CMR / Yuk xati"},
        ]
    }
