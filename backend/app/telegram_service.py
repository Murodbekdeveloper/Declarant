"""
Telegram tasdiqlash xizmati.

Oqim:
  1. send_confirmation(form_fields, goods) — barcha deklaratsiya ma'lumotlari yozilgan
     xabarni @unbrackX ga yuboradi, ostida ✅ Tasdiqlayman / ❌ Rad etaman tugmalari.
  2. BITTA fon-poller getUpdates orqali callback'larni kuzatadi (race bo'lmasligi uchun
     yagona consumer). Tugma bosilganda qaror saqlanadi, xabar yangilanadi.
  3. get_status(token) — frontend qarorni so'rab turadi: pending|confirmed|rejected.

100% ishonchlilik uchun:
  - Xabar yuborishdan OLDIN offset eski update'lardan o'tkaziladi (eski /start bosishlar
    callback deb hisoblanmaydi).
  - Bir token uchun BIRINCHI qaror yakuniy (qayta bosish e'tiborsiz qoldiriladi).
  - callback'ga answerCallbackQuery beriladi (Telegram'da spinner qotmaydi).
"""

import asyncio
import logging
import uuid
from typing import Any, Optional

import requests

from app.config import settings

logger = logging.getLogger(__name__)

_API = "https://api.telegram.org/bot{token}/{method}"

# Token holati
_decisions: dict[str, str] = {}      # token -> "confirmed" | "rejected"
_pending: dict[str, int] = {}        # token -> message_id (tasdiq kutilayotgan)
_offset: Optional[int] = None        # getUpdates offset
_poller_task: Optional[asyncio.Task] = None
_init_lock = asyncio.Lock()


def _call(method: str, payload: dict, timeout: int = 30) -> dict:
    """Telegram API ga sinxron so'rov (to_thread ichida chaqiriladi)."""
    url = _API.format(token=settings.telegram_bot_token, method=method)
    resp = requests.post(url, json=payload, timeout=timeout)
    data = resp.json()
    if not data.get("ok"):
        logger.warning("Telegram %s xato: %s", method, data)
    return data


# ---------------------------------------------------------------- xabar matni

# Asosiy maydonlar uchun o'zbekcha label (xabarda chiroyli ko'rinishi uchun)
_LABELS: dict[str, str] = {
    "transport_type": "Transport turi",
    "start_country": "Yuk boshlangan davlat",
    "end_country": "Yuk tugaydigan davlat",
    "declarant_type": "Deklarant",
    "carrier.country": "Tashuvchi davlati",
    "carrier.tax_id": "Tashuvchi STIR",
    "carrier.name": "Tashuvchi nomi",
    "transport.plate": "Davlat raqami",
    "transport.country": "Ro'yxatdan o'tgan davlat",
    "transport.make_model": "Modeli/markasi",
    "transport.vin": "VIN",
    "transport.unladen_mass_kg": "Yuksiz vazni (kg)",
    "transport.engine_power_hp": "Dvigatel quvvati",
    "transport.year": "Ishlab chiqarilgan yili",
    "transport.trailer_plate": "Tirkama raqami",
    "driver.citizenship": "Haydovchi fuqaroligi",
    "driver.jshshir": "JShShIR",
    "driver.passport_number": "Pasport",
    "driver.last_name": "Familiya",
    "driver.first_name": "Ism",
    "driver.phone": "Telefon",
    "cargo_docs.smr_number": "CMR raqami",
    "cargo_docs.smr_date": "CMR sanasi",
    "cargo_docs.invoice_number": "Invoice raqami",
    "cargo_docs.invoice_date": "Invoice sanasi",
    "cargo_docs.delivery_terms": "Yetkazib berish sharti",
    "cargo_docs.packages_count": "O'rinlar soni",
    "cargo_docs.weight_kg": "Vazn (kg)",
    "cargo_docs.sender": "Jo'natuvchi",
    "cargo_docs.receiver": "Qabul qiluvchi",
}


def _esc(s: Any) -> str:
    """HTML uchun xavfsiz."""
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))


def format_message(form_fields: dict, goods: Optional[list] = None) -> str:
    lines = ["📋 <b>Yangi deklaratsiya — tasdiqlash</b>", ""]

    def add(key: str):
        v = form_fields.get(key)
        if v in (None, "", [], False):
            return
        label = _LABELS.get(key, key)
        lines.append(f"• <b>{_esc(label)}:</b> {_esc(v)}")

    # Tartib bo'yicha asosiy maydonlar
    for k in _LABELS:
        add(k)

    # Labelda yo'q, lekin to'ldirilgan boshqa maydonlar
    extra = [k for k, v in form_fields.items()
             if k not in _LABELS and k != "goods" and v not in (None, "", [], False)]
    for k in extra:
        lines.append(f"• <b>{_esc(k)}:</b> {_esc(form_fields.get(k))}")

    # Tovarlar
    goods = goods or form_fields.get("goods") or []
    if isinstance(goods, list) and goods:
        lines.append("")
        lines.append(f"📦 <b>Tovarlar ({len(goods)} ta):</b>")
        for i, g in enumerate(goods[:20], 1):
            if not isinstance(g, dict):
                continue
            name = _esc(g.get("name") or "—")
            hs = _esc(g.get("hs_code") or "—")
            qty = _esc(g.get("quantity") or "—")
            lines.append(f"  {i}) {name} | HS: {hs} | miqdor: {qty}")

    lines.append("")
    lines.append("👇 Ushbu ma'lumotlarni tasdiqlaysizmi?")
    return "\n".join(lines)


# ---------------------------------------------------------------- poller

async def _init_offset_once():
    """Poller ishga tushishidan oldin eski update'larni o'tkazib yuborish."""
    global _offset
    if _offset is not None:
        return
    try:
        data = await asyncio.to_thread(_call, "getUpdates", {"timeout": 0, "offset": -1}, 10)
        results = data.get("result", [])
        if results:
            _offset = results[-1]["update_id"] + 1
        else:
            _offset = 0
        logger.info("Telegram poller offset boshlandi: %s", _offset)
    except Exception as e:
        logger.warning("Telegram offset init xato: %s", e)
        _offset = 0


async def _poll_loop():
    """Yagona consumer — getUpdates long-poll, callback'larni qarorlarga aylantiradi."""
    global _offset
    logger.info("Telegram poller ishga tushdi")
    while True:
        try:
            data = await asyncio.to_thread(
                _call, "getUpdates",
                {"timeout": 25, "offset": _offset, "allowed_updates": ["callback_query"]},
                35,
            )
            for upd in data.get("result", []):
                _offset = upd["update_id"] + 1
                cq = upd.get("callback_query")
                if not cq:
                    continue
                cb_data = cq.get("data", "")
                cb_id = cq.get("id")
                msg = cq.get("message", {})
                chat_id = msg.get("chat", {}).get("id")
                msg_id = msg.get("message_id")

                decision = None
                token = None
                if cb_data.startswith("confirm:"):
                    decision, token = "confirmed", cb_data[len("confirm:"):]
                elif cb_data.startswith("reject:"):
                    decision, token = "rejected", cb_data[len("reject:"):]

                if not token:
                    continue

                # BIRINCHI qaror yakuniy
                already = token in _decisions
                if not already:
                    _decisions[token] = decision
                    _pending.pop(token, None)

                final = _decisions.get(token, decision)
                ack_text = "✅ Tasdiqlandi" if final == "confirmed" else "❌ Rad etildi"

                # Spinnerni to'xtatish
                await asyncio.to_thread(_call, "answerCallbackQuery",
                                        {"callback_query_id": cb_id, "text": ack_text}, 10)
                # Xabarni yangilash + tugmalarni olib tashlash
                if chat_id and msg_id and not already:
                    new_text = (msg.get("text") or "Deklaratsiya") + f"\n\n— <b>{ack_text}</b>"
                    await asyncio.to_thread(_call, "editMessageText", {
                        "chat_id": chat_id, "message_id": msg_id,
                        "text": new_text, "parse_mode": "HTML",
                    }, 10)
                logger.info("Telegram qaror: token=%s → %s", token, final)
        except Exception as e:
            logger.warning("Telegram poll xato: %s", e)
            await asyncio.sleep(3)


async def _ensure_poller():
    global _poller_task
    async with _init_lock:
        await _init_offset_once()
        if _poller_task is None or _poller_task.done():
            _poller_task = asyncio.create_task(_poll_loop())


# ---------------------------------------------------------------- public API

async def send_confirmation(form_fields: dict, goods: Optional[list] = None) -> dict:
    """Xabarni yuboradi, token qaytaradi. Tasdiq fon-poller orqali keladi."""
    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        raise RuntimeError("Telegram bot token/chat_id sozlanmagan")

    # Avval poller + offset tayyor bo'lsin (callback yo'qolmasligi uchun)
    await _ensure_poller()

    token = uuid.uuid4().hex
    text = format_message(form_fields, goods)
    keyboard = {
        "inline_keyboard": [[
            {"text": "✅ Tasdiqlayman", "callback_data": f"confirm:{token}"},
            {"text": "❌ Rad etaman", "callback_data": f"reject:{token}"},
        ]]
    }
    data = await asyncio.to_thread(_call, "sendMessage", {
        "chat_id": settings.telegram_chat_id,
        "text": text,
        "parse_mode": "HTML",
        "reply_markup": keyboard,
    }, 30)

    if not data.get("ok"):
        raise RuntimeError(f"Telegram xabar yuborilmadi: {data.get('description', data)}")

    _pending[token] = data["result"]["message_id"]
    logger.info("Telegram tasdiq xabari yuborildi: token=%s", token)
    return {"token": token}


def get_status(token: str) -> str:
    """pending | confirmed | rejected | unknown"""
    if token in _decisions:
        return _decisions[token]
    if token in _pending:
        return "pending"
    return "unknown"
