"""
WebSocket connection manager — har bir job_id uchun bitta active connection saqlaydi.
Frontend POST /api/upload qiladi → job_id oladi → /ws/process/{job_id} ga ulanib progress oladi.
"""

import asyncio
import json
import logging
from typing import Optional

from fastapi import WebSocket
from pydantic import BaseModel

logger = logging.getLogger(__name__)


class ConnectionManager:
    def __init__(self):
        self._connections: dict[str, WebSocket] = {}
        self._lock = asyncio.Lock()
        self._buffered: dict[str, list[BaseModel]] = {}

    async def connect(self, job_id: str, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self._connections[job_id] = ws

        # Buffer'da kutib turgan eventlarni darrov yuborish
        buffered = self._buffered.pop(job_id, [])
        for event in buffered:
            await self._send_raw(ws, event)

    async def disconnect(self, job_id: str):
        async with self._lock:
            self._connections.pop(job_id, None)

    async def send(self, job_id: str, event: BaseModel):
        """
        Event'ni yuborish. Agar connection hali ochilmagan bo'lsa — buffer'ga qo'shadi.
        """
        ws: Optional[WebSocket] = None
        async with self._lock:
            ws = self._connections.get(job_id)

        if ws is None:
            # Hali ulanmagan — buffer
            self._buffered.setdefault(job_id, []).append(event)
            return

        try:
            await self._send_raw(ws, event)
        except Exception as e:
            logger.warning("WS send failed for %s: %s", job_id, e)
            await self.disconnect(job_id)
            # Saqlab qolaylik, qayta ulansa qaytaramiz
            self._buffered.setdefault(job_id, []).append(event)

    async def _send_raw(self, ws: WebSocket, event: BaseModel):
        await ws.send_text(event.model_dump_json())


manager = ConnectionManager()
