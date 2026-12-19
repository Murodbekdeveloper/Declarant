"""
Gemini Client — Key + Model rotation engine.

Vazifa:
  - Bir API key 429 (rate limit) bo'lsa, AVTOMATIK keyingi key'ga o'tib
    O'SHA chaqiruvni qaytadan yuboradi (uzilish bo'lmasin)
  - Agar barcha keylar limit bo'lsa, model fallback'ga o'tadi
  - Foydalanuvchi hech narsani sezmaydi — natija keladi

Rotation tartibi:
  Key 1 + Model A → 429? → Key 2 + Model A → 429? → ... → Key N + Model A
                                                                ↓ 429?
                                            Key 1 + Model B → ... va h.k.

Eslatmalar:
  - 429 kelganda kalit "lock" qilinadi (ma'lum vaqtga ishlatilmaydi)
  - Reset vaqti retry_after header'idan olinadi
  - Boshqa xatolar (500, network) — qayta urinish boshqacha
"""

import logging
import re
import time
from typing import Any

import google.generativeai as genai
from PIL import Image

from app.config import settings

logger = logging.getLogger(__name__)

# Barcha kalitlar 429 cooldown'da bo'lsa, shu sekunddan kam kutish kerak bo'lsa
# kutib turamiz (daqiqalik rate-limit ~60s da tiklanadi); ko'proq bo'lsa fail.
MAX_BLOCKED_WAIT_SECONDS = 70

# Bitta generate_content chaqiruvi uchun maksimal vaqt (sekund). Gemini 503 "high demand"
# bo'lsa SDK ichida uzoq qayta urinmasin — shu vaqtdan oshsa to'xtab, boshqa modelga o'tamiz.
REQUEST_TIMEOUT_SECONDS = 75


class GeminiClientError(Exception):
    pass


class GeminiClient:
    """Multi-key + multi-model Gemini wrapper."""

    # Model fallback tartibi — 2.5-flash band (503) bo'lsa, yengilroq/boshqa modelga o'tadi.
    # Eslatma: gemini-2.0-flash ISHDAN CHIQARILGAN (404), shuning uchun ro'yxatda yo'q.
    DEFAULT_MODELS = [
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-flash-latest",
    ]

    def __init__(self):
        self.keys: list[str] = settings.gemini_keys_list
        if not self.keys:
            raise GeminiClientError("Hech qanday Gemini API key topilmadi (.env GEMINI_API_KEY)")

        # Har kalit uchun "unblock vaqti" — agar 429 bo'lsa, shu vaqtgacha ishlatilmaydi
        self._key_blocked_until: dict[int, float] = {}
        self._current_key_idx = 0

        # Joriy konfigured key (genai global state)
        self._configured_key = None
        self._configure(self.keys[0])

        logger.info("GeminiClient: %d ta key yuklandi", len(self.keys))

    def _configure(self, key: str):
        """genai globalini berilgan key bilan sozlash."""
        if self._configured_key != key:
            genai.configure(api_key=key)
            self._configured_key = key

    def _is_key_available(self, idx: int) -> bool:
        """Kalit bloklangan emasmi (429 cooldown tugaganmi)?"""
        until = self._key_blocked_until.get(idx, 0)
        return time.time() >= until

    def _next_available_key_idx(self, after: int = -1) -> int | None:
        """`after` dan keyingi available kalit idx'ini topish."""
        n = len(self.keys)
        for offset in range(1, n + 1):
            idx = (after + offset) % n
            if self._is_key_available(idx):
                return idx
        return None

    def _extract_retry_after(self, err_msg: str) -> int:
        """Xato matnidan 'Please retry in X seconds' ni olish."""
        m = re.search(r"retry[_ ]?(?:in|after|delay)[: ]+(\d+(?:\.\d+)?)", err_msg, re.IGNORECASE)
        if m:
            return int(float(m.group(1))) + 1  # 1 sek bufer
        return 60  # default

    def _is_rate_limit_error(self, err: Exception) -> bool:
        s = str(err)
        return ("429" in s
                or "ResourceExhausted" in s
                or "quota" in s.lower()
                or "rate limit" in s.lower())

    def _is_auth_error(self, err: Exception) -> bool:
        """401 — kalit yaroqsiz (noto'g'ri format yoki bekor qilingan)."""
        s = str(err)
        return ("401" in s
                or "invalid authentication" in s.lower()
                or "ACCESS_TOKEN_TYPE_UNSUPPORTED" in s
                or "API_KEY_INVALID" in s
                or "Unauthenticated" in s)

    def _is_model_not_found(self, err: Exception) -> bool:
        s = str(err).lower()
        return "404" in s and (
            "not found" in s
            or "no longer available" in s
            or "not supported" in s
            or "is not available" in s
            or "deprecated" in s
        )

    def _is_overload_error(self, err: Exception) -> bool:
        """503/504 — Gemini serveri band ("high demand") yoki timeout. Boshqa modelga o'tamiz."""
        s = str(err).lower()
        return ("503" in s
                or "504" in s
                or "high demand" in s
                or "overloaded" in s
                or "service unavailable" in s
                or "serviceunavailable" in s
                or "deadline" in s
                or "timeout" in s
                or "internal" in s and "500" in s)

    # ====================================================================
    # ASOSIY: generate_content with full rotation
    # ====================================================================

    def generate_content(
        self,
        contents: list[Any],
        generation_config: dict | None = None,
        models: list[str] | None = None,
    ):
        """
        Bitta API call — agar 429 bo'lsa, kalit/model o'zgartirib QAYTADAN urinadi.
        Foydalanuvchi natija oladi (yoki barcha urinishlar fail bo'ladi).
        """
        models_to_try = models or [settings.gemini_model]
        # Default fallback'lar
        for m in self.DEFAULT_MODELS:
            if m not in models_to_try:
                models_to_try.append(m)

        last_error = None
        total_attempts = 0
        max_total = len(self.keys) * len(models_to_try)

        for model_name in models_to_try:
            # Har model uchun barcha keylarni sinashga harakat
            for _ in range(len(self.keys)):
                # Mavjud key topish
                if not self._is_key_available(self._current_key_idx):
                    nxt = self._next_available_key_idx(self._current_key_idx)
                    if nxt is None:
                        # Barcha keylar bloklangan — eng erta tiklaniqigani kut yoki break
                        soonest = min(self._key_blocked_until.values()) if self._key_blocked_until else 0
                        wait = max(0, soonest - time.time())
                        # Daqiqalik (per-minute) rate-limit ~60s da tiklanadi —
                        # qisqa cooldown'ni kutib turamiz, darhol fail qilmaymiz.
                        if wait <= MAX_BLOCKED_WAIT_SECONDS:
                            logger.info("Hamma keylar bloklangan, %ds kutilmoqda...", int(wait) + 1)
                            time.sleep(wait + 0.5)
                            continue
                        # Juda uzoq kutish kerak (kunlik kvota?) — keyingi modelga o'tamiz
                        logger.warning("Hamma keylar bloklangan (%ds kerak), keyingi modelga", int(wait))
                        break
                    self._current_key_idx = nxt

                key = self.keys[self._current_key_idx]
                self._configure(key)
                total_attempts += 1

                try:
                    model = genai.GenerativeModel(model_name)
                    response = model.generate_content(
                        contents,
                        generation_config=generation_config or {},
                        request_options={"timeout": REQUEST_TIMEOUT_SECONDS},
                    )
                    logger.info(
                        "✅ Gemini OK: model=%s key=#%d attempt=%d",
                        model_name, self._current_key_idx + 1, total_attempts,
                    )
                    return response

                except Exception as e:
                    last_error = e
                    err_msg = str(e)

                    if self._is_rate_limit_error(e):
                        # Joriy kalit'ni cooldown'ga qo'yish
                        retry_after = self._extract_retry_after(err_msg)
                        self._key_blocked_until[self._current_key_idx] = time.time() + retry_after
                        logger.warning(
                            "⚠️ 429 key #%d (%s): %ds cooldown → keyingi key/model",
                            self._current_key_idx + 1, model_name, retry_after,
                        )
                        nxt = self._next_available_key_idx(self._current_key_idx)
                        if nxt is None:
                            break
                        self._current_key_idx = nxt
                        continue

                    elif self._is_auth_error(e):
                        # Kalit yaroqsiz — uzoq vaqtga bloklash (sessiya davomida)
                        self._key_blocked_until[self._current_key_idx] = time.time() + 24 * 3600
                        logger.warning(
                            "🔐 401 key #%d (%s): kalit yaroqsiz → keyingi key",
                            self._current_key_idx + 1, model_name,
                        )
                        nxt = self._next_available_key_idx(self._current_key_idx)
                        if nxt is None:
                            break
                        self._current_key_idx = nxt
                        continue

                    elif self._is_model_not_found(e):
                        logger.warning("Model %s mavjud emas — keyingi modelga", model_name)
                        break

                    elif self._is_overload_error(e):
                        # 503/timeout — Gemini serveri band. Shu modelni tashlab,
                        # KEYINGI modelga o'tamiz (kalit aybdor emas, bloklamaymiz).
                        logger.warning("⏳ 503/timeout (%s key #%d): server band → keyingi model",
                                       model_name, self._current_key_idx + 1)
                        time.sleep(1.0)
                        break

                    else:
                        # Boshqa xato — bu model uchun retry qilmaymiz
                        logger.error("Gemini xato (model=%s key=#%d): %s",
                                     model_name, self._current_key_idx + 1, err_msg[:200])
                        raise GeminiClientError(f"Gemini xato: {err_msg[:300]}")

                if total_attempts >= max_total:
                    break

            if total_attempts >= max_total:
                break

        raise GeminiClientError(
            f"Barcha {len(self.keys)} key va {len(models_to_try)} model fail bo'ldi. "
            f"Oxirgi xato: {str(last_error)[:300] if last_error else 'unknown'}"
        )

    # ====================================================================
    # Holat — debug/monitoring uchun
    # ====================================================================

    def status(self) -> dict:
        now = time.time()
        return {
            "keys_count": len(self.keys),
            "current_key_idx": self._current_key_idx,
            "blocked_keys": [
                {"idx": i, "blocked_for_seconds": int(until - now)}
                for i, until in self._key_blocked_until.items()
                if until > now
            ],
            "available_keys_count": sum(1 for i in range(len(self.keys)) if self._is_key_available(i)),
        }


# Global singleton — uvicorn startup'da yaratiladi
_client: GeminiClient | None = None


def get_client() -> GeminiClient:
    global _client
    if _client is None:
        _client = GeminiClient()
    return _client
