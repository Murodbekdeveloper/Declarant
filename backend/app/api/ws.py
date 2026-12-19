"""
WebSocket endpoint — /ws/process/{job_id}
Frontend ulanadi va processing progress'ini real-time oladi.
"""

import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.websocket_manager import manager

logger = logging.getLogger(__name__)
router = APIRouter(tags=["websocket"])


@router.websocket("/ws/process/{job_id}")
async def ws_process(websocket: WebSocket, job_id: str):
    await manager.connect(job_id, websocket)
    logger.info("WS connected: %s", job_id)
    try:
        while True:
            # Client'dan kelayotgan ping/pong'ni kutamiz — connection alive saqlaydi
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        logger.info("WS disconnected: %s", job_id)
    finally:
        await manager.disconnect(job_id)
