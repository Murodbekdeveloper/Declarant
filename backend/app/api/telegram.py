"""
POST /api/telegram/send-confirmation — deklaratsiyani @unbrackX ga tasdiqlashga yuboradi.
GET  /api/telegram/status/{token}    — tasdiq holatini so'raydi (frontend poll qiladi).
"""

import logging
from typing import Any, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app import telegram_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/telegram", tags=["telegram"])


class ConfirmRequest(BaseModel):
    form_fields: dict[str, Any]
    goods: Optional[list] = None


class ConfirmResponse(BaseModel):
    token: str


class StatusResponse(BaseModel):
    status: str  # pending | confirmed | rejected | unknown


@router.post("/send-confirmation", response_model=ConfirmResponse)
async def send_confirmation(req: ConfirmRequest):
    try:
        result = await telegram_service.send_confirmation(req.form_fields, req.goods)
        return ConfirmResponse(token=result["token"])
    except Exception as e:
        logger.error("Telegram send-confirmation xato: %s", e)
        raise HTTPException(500, f"Telegram'ga yuborilmadi: {e}")


@router.get("/status/{token}", response_model=StatusResponse)
async def status(token: str):
    return StatusResponse(status=telegram_service.get_status(token))
