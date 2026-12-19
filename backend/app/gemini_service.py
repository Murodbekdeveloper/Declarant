"""
Google Gemini Vision API wrapper.

Yondashuv: PAGE-BY-PAGE EXTRACTION
  - Har sahifa alohida API call
  - Har sahifa o'z fokuslanган promptini oladi (sahifa N/M)
  - Backend merger natijalarni birlashtiradi
"""

import json
import logging
import re
import time
from typing import Any, Optional

from PIL import Image

from app.config import settings
from app.gemini_client import get_client, GeminiClientError
from app.models import DocumentType
from app.prompts import (
    DOC_TYPE_DETECTION_PROMPT,
    get_extraction_prompt,
    get_extraction_prompt_for_page,
)

logger = logging.getLogger(__name__)


class GeminiError(Exception):
    pass


def _ensure_configured():
    if not settings.gemini_api_key:
        raise GeminiError("GEMINI_API_KEY o'rnatilmagan (.env faylda)")
    # GeminiClient o'zi konfiguratsiya qiladi


def _parse_json_response(text: str) -> dict[str, Any]:
    """Gemini javobini parsing — markdown, kesilgan, va trailing data uchun mustahkam."""
    text = text.strip()

    # 1. Markdown code block tozalash
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    # 2. Birinchi { dan boshlanish
    start = text.find("{")
    if start < 0:
        raise GeminiError("AI javobida JSON yo'q")
    text = text[start:]

    # 3. Direct parse — eng oddiy holat
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        # 3a. "Extra data" — birinchi JSON object'ni ajratib oling
        if "Extra data" in str(e):
            obj = _extract_first_json_object(text)
            if obj is not None:
                return obj

    # 4. Oxiri to'g'ri yopilmagan — repair urinish
    repaired = _try_repair_truncated_json(text)
    if repaired is not None:
        try:
            return json.loads(repaired)
        except json.JSONDecodeError:
            pass

    # 5. Birinchi balanced JSON object'ni topish
    obj = _extract_first_json_object(text)
    if obj is not None:
        return obj

    # 6. Trailing junk — eng oxirgi } gacha qirqish
    end = text.rfind("}")
    if end > 0:
        try:
            return json.loads(text[:end + 1])
        except json.JSONDecodeError as e:
            logger.error("JSON parse failed (even after trim): %s\nRaw[:1500]: %s", e, text[:1500])

    raise GeminiError(f"AI javobi JSON emas (token limit yoki format xatosi)")


def _extract_first_json_object(text: str) -> dict | None:
    """Stack-based parser — birinchi to'liq balanced JSON object'ni topadi."""
    if not text or text[0] != '{':
        return None

    in_string = False
    escape_next = False
    depth = 0

    for i, ch in enumerate(text):
        if escape_next:
            escape_next = False
            continue
        if ch == '\\' and in_string:
            escape_next = True
            continue
        if ch == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[:i + 1])
                except json.JSONDecodeError:
                    return None
    return None


def _try_repair_truncated_json(text: str) -> str | None:
    """
    Kesilgan JSON'ni tuzatishga urinish:
      - Yopilmagan stringlarni yopish
      - Yopilmagan { va [ larni yopish
    """
    # Quick check — already balanced?
    if text.count('{') == text.count('}') and text.count('[') == text.count(']'):
        return None

    # Stringlarni hisoblash (escape character'larni hisobga olib)
    in_string = False
    escape_next = False
    stack: list[str] = []
    last_complete_pos = -1

    for i, ch in enumerate(text):
        if escape_next:
            escape_next = False
            continue
        if ch == '\\' and in_string:
            escape_next = True
            continue
        if ch == '"' and not escape_next:
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == '{':
            stack.append('}')
        elif ch == '[':
            stack.append(']')
        elif ch == '}' or ch == ']':
            if stack and stack[-1] == ch:
                stack.pop()
                if not stack:
                    last_complete_pos = i
            else:
                return None  # malformed

    # Endi text kesilgan deb hisoblaymiz
    # Open stringni yopish kerakmi?
    repaired = text

    # Trailing comma olib tashlash
    repaired = re.sub(r",\s*$", "", repaired)
    # Trailing key without value: "key":
    repaired = re.sub(r'"\s*:\s*$', '": null', repaired)
    # Trailing key with just key opened: "key
    repaired = re.sub(r'"[^"]*$', 'null', repaired) if in_string else repaired

    # Stack'da qolgan elementlarni yopish (teskari tartibda)
    for closing in reversed(stack):
        repaired += closing

    return repaired


# ===== Public API =====

def detect_document_type(image: Image.Image) -> tuple[DocumentType, int, str]:
    """
    Hujjat turini aniqlash — odatda 1-sahifa rasmidan.
    Returns: (doc_type, confidence_percent, reasoning)
    Key rotation: 429 bo'lsa avtomatik boshqa key bilan davom etadi.
    """
    _ensure_configured()
    client = get_client()
    try:
        response = client.generate_content(
            [DOC_TYPE_DETECTION_PROMPT, image],
            generation_config={"temperature": 0.1, "response_mime_type": "application/json"},
        )
    except GeminiClientError as e:
        raise GeminiError(str(e))
    if not response.text:
        raise GeminiError("Gemini bo'sh javob qaytardi (detect)")

    data = _parse_json_response(response.text)
    raw_type = data.get("document_type", "UNKNOWN")
    try:
        doc_type = DocumentType(raw_type)
    except ValueError:
        doc_type = DocumentType.UNKNOWN

    confidence = int(data.get("confidence", 0))
    reasoning = str(data.get("reasoning", ""))
    return doc_type, confidence, reasoning


def extract_page(
    image: Image.Image,
    doc_type: DocumentType,
    page_index: int,
    total_pages: int,
    source_file: Optional[str] = None,
    source_page: Optional[int] = None,
) -> tuple[dict[str, Any], int, int]:
    """
    Bitta sahifani tahlil qilish.
    Returns: (extracted_data, tokens_used, elapsed_ms)
    """
    _ensure_configured()

    if doc_type == DocumentType.UNKNOWN:
        raise GeminiError("UNKNOWN turidagi hujjatdan ma'lumot chiqarib bo'lmaydi")

    prompt = get_extraction_prompt_for_page(
        doc_type, page_index, total_pages, source_file, source_page,
    )
    # TEZLIK: mapping bosqichi baribir rasmlarni o'zi qaytadan o'qiydi va raw_text'ni
    # 300 belgigacha kesadi — shuning uchun bu yerda to'liq matn dumpini SO'RAMAYMIZ.
    # Faqat strukturalangan maydonlar → ancha kichik output → ~2x tezroq generatsiya.
    prompt += (
        "\n\n⚡ TEZLIK QOIDASI: Javobni IXCHAM qil. \"raw_text\" maydonini QO'SHMA "
        "(yoki bo'sh qoldir). Faqat aniq strukturalangan maydonlarni (raqamlar, sanalar, "
        "ismlar, manzillar, identifikatorlar) JSON'ga chiqar. Izoh yozma."
    )

    client = get_client()
    start_ms = time.time() * 1000
    try:
        response = client.generate_content(
            [prompt, image],
            generation_config={
                "temperature": 0.1,
                "response_mime_type": "application/json",
                "max_output_tokens": 8192,
            },
        )
    except GeminiClientError as e:
        raise GeminiError(str(e))
    elapsed_ms = int((time.time() * 1000) - start_ms)
    logger.info("Gemini extract %s page %d/%d: %dms",
                doc_type.value, page_index, total_pages, elapsed_ms)

    if not response.text:
        raise GeminiError(f"Sahifa {page_index} uchun bo'sh javob")

    data = _parse_json_response(response.text)

    tokens = 0
    try:
        meta = response.usage_metadata
        tokens = (meta.prompt_token_count or 0) + (meta.candidates_token_count or 0)
    except Exception:
        tokens = 0

    return data, tokens, elapsed_ms
