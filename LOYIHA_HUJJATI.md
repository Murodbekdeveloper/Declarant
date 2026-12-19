# 📖 Loyiha hujjati — Bojxona AI deklaratsiya yordamchisi

Bu hujjat loyihaning **qanday ishlashini**, **arxitekturasini** va **texnik qarorlarni** tushuntiradi.
Ishga tushirish uchun: **[ISHGA_TUSHIRISH.md](ISHGA_TUSHIRISH.md)**.

---

## 1. Loyiha nima qiladi?

Foydalanuvchi bojxona hujjatlarining rasmlarini (CMR, invoice, pasport, tex passport, packing list...)
yuklaydi → **AI (Google Gemini Vision)** ularni o'qiydi → O'zbekiston bojxona **deklaratsiya formasini
avtomatik to'ldiradi** (select'larga to'g'ri kodlarni tanlaydi) → foydalanuvchi tekshiradi →
**Telegram orqali tasdiqlashga yuboradi**.

---

## 2. Umumiy arxitektura

```
┌─────────────┐   rasm yuklash    ┌──────────────────────────────────────┐
│  Frontend   │ ────────────────► │              Backend (FastAPI)        │
│  (Next.js)  │                   │                                       │
│             │ ◄──── WebSocket ──│  1) /api/upload    → fayllarni saqlash │
│  deklaratsiya│   (progress)     │  2) extractor      → har rasmni Gemini│
│   formasi   │                   │     (PARALLEL) bilan o'qish           │
│             │ ──── mapping ────►│  3) /api/forms/map → formaga moslash  │
│             │ ◄──── form_fields │     (Gemini + rasmlar)                │
│             │                   │                                       │
│  Telegram   │ ── send + poll ──►│  4) /api/telegram  → tasdiqlash       │
│   panel     │ ◄── confirmed ────│     (Telegram bot + fon poller)       │
└─────────────┘                   └──────────────────────────────────────┘
                                                  │
                                       Google Gemini API
                                       Telegram Bot API
```

- **Ma'lumotlar bazasi:** SQLite (`backend/bojxona.db`) — avtomatik yaratiladi.
- **Fayllar:** `backend/uploads/YYYY/MM/` ichida saqlanadi.

---

## 3. To'liq ish jarayoni (pipeline)

### 3.1. Yuklash (`POST /api/upload`)
- Frontend bir nechta rasmni yuboradi → backend saqlaydi, `job_id` qaytaradi.
- Darhol javob qaytadi; tahlil **fon vazifasida** (`process_document`) boshlanadi.
- Frontend `/ws/process/{job_id}` **WebSocket** orqali real-time progressni oladi.

### 3.2. Tahlil / extraction ([extractor.py](backend/app/extractor.py))
- Har bir fayl sahifalarga bo'linadi ([page_splitter.py](backend/app/page_splitter.py)).
- **Barcha sahifalar PARALLEL** (concurrency=20) Gemini'ga yuboriladi — ketma-ket emas.
- Har sahifa GENERIC universal prompt bilan o'qiladi ([prompts.py](backend/app/prompts.py)) →
  strukturalangan JSON (raqamlar, sanalar, ismlar, identifikatorlar).
- Natija bazaga saqlanadi.

### 3.3. Formaga moslashtirish / mapping ([mapping_engine.py](backend/app/mapping_engine.py))
- `POST /api/forms/map-existing/{job_id}` chaqiriladi.
- Gemini'ga **extracted data + asl rasmlar** (8 tagacha) yuboriladi.
- Gemini bojxona forma sxemasiga ([form_schemas.py](backend/app/form_schemas.py)) qarab
  har maydonni to'ldiradi va **select'larga to'g'ri kodni** tanlaydi
  (masalan davlat: `156=Xitoy`, valyuta: `840=USD`, transport: `20=Yuk mashina`).
- Natija: `form_fields` + `field_metadata` (qaysi maydon qaysi fayldan, ishonch darajasi).

### 3.4. Forma to'lishi (frontend)
- `applyMapping()` ([form-store.tsx](frontend/src/lib/form-store.tsx)) maydonlarni to'ldiradi.
- Foydalanuvchi qo'lda tahrirlashi mumkin (auto_filled belgisi o'chadi).

### 3.5. Telegram tasdiqlash ([telegram_service.py](backend/app/telegram_service.py))
- Pastga qarang (4-bo'lim).

---

## 4. Telegram tasdiqlash tizimi (muhim)

**Maqsad:** jarayon oxirida barcha forma ma'lumotlari **@unbrackX** ga yuboriladi, u tasdiqlaydi/rad etadi,
natija ekranda ko'rinadi.

**Oqim:**
1. Frontend **"Tasdiqlashga yuborish"** → `POST /api/telegram/send-confirmation` (forma maydonlari + tovarlar).
2. Backend xabarni chiroyli formatda (`@declarant1_bot` orqali) `chat_id=7698714928` ga yuboradi —
   ostida **✅ Tasdiqlayman / ❌ Rad etaman** inline tugmalari. `token` qaytadi.
3. **Bitta fon-poller** (`getUpdates` long-polling) tugma bosilishini kuzatadi.
4. Frontend har 2 soniyada `GET /api/telegram/status/{token}` so'rab turadi.
5. Tugma bosilganda:
   - poller qarorni saqlaydi (`confirmed`/`rejected`)
   - `answerCallbackQuery` (Telegram spinnerini to'xtatadi)
   - `editMessageText` (xabarni "✅ Tasdiqlandi" ga yangilaydi, tugmalarni olib tashlaydi)
6. Frontend status'ni ko'radi:
   - `confirmed` → **"✅ Yuborildi — success"**
   - `rejected` → **"↩️ Qaytarildi"**
   - 3 daqiqada javob yo'q → **"⌛ Javob kelmadi"**

**Ishonchlilik uchun (xato bo'lmasligi uchun) qilingan choralar:**
- **Yagona poller** (bitta `getUpdates` consumer) — race/dublikat bo'lmaydi.
- Xabar yuborishdan **oldin offset** eski update'lardan o'tkaziladi — eski `/start` bosishlar
  yangi callback deb hisoblanmaydi.
- **Birinchi qaror yakuniy** — qayta yoki ikkala tugma bosilsa, birinchisi qoladi.
- Har token noyob (`uuid`) — callback'lar aniq mos token'ga bog'lanadi.

> ⚠️ Eslatma: tasdiqlovchi foydalanuvchi **avval botga `/start`** bosgan bo'lishi shart
> (Telegram bot username bilan emas, faqat `chat_id` bilan xabar yubora oladi).
> Yangi foydalanuvchi chat_id sini olish: `https://api.telegram.org/bot<TOKEN>/getUpdates`.

---

## 5. Asosiy fayllar

### Backend (`backend/app/`)
| Fayl | Vazifasi |
|------|----------|
| `main.py` | FastAPI ilova, router'lar, CORS, startup |
| `api/upload.py` | `POST /api/upload` — fayl yuklash + tahlil boshlash |
| `api/forms.py` | `POST /api/forms/map-existing/{job_id}` — formaga moslashtirish |
| `api/ws.py` | `/ws/process/{job_id}` — real-time progress WebSocket |
| `api/telegram.py` | `/api/telegram/*` — tasdiqlash endpointlari |
| `extractor.py` | Fon tahlil — **parallel** extraction, WS progress |
| `gemini_service.py` | Gemini extract chaqiruvlari (yengil, tez) |
| `gemini_client.py` | Multi-model rotation, 429/503 chidamlilik, timeout |
| `mapping_engine.py` | Extracted data + rasmlar → forma maydonlari |
| `prompts.py` | Gemini promptlari (GENERIC universal + tur-aniq) |
| `form_schemas.py` | Bojxona forma sxemasi (maydonlar, select kodlari) |
| `page_splitter.py` | PDF→rasm render, JPG ochish |
| `telegram_service.py` | Telegram bot: yuborish + fon poller |
| `models.py`, `database.py`, `storage.py` | DB modellari, sessiya, fayl saqlash |

### Frontend (`frontend/src/`)
| Fayl | Vazifasi |
|------|----------|
| `app/(app)/declarations/new/page.tsx` | Asosiy deklaratsiya sahifasi (stepper + bosqichlar) |
| `components/wizard/ai-upload.tsx` | AI yuklash widgeti (upload → WS → mapping) |
| `components/wizard/telegram-confirm.tsx` | Telegram tasdiqlash paneli |
| `components/wizard/steps/step1..5-*.tsx` | Forma bosqichlari (umumiy, transport, yuk, kafolat, hujjatlar) |
| `lib/form-store.tsx` | Global forma holati (maydonlar + meta + tovarlar) |
| `lib/api.ts` | Backend bilan barcha so'rovlar |

---

## 6. API endpointlari

| Method | Endpoint | Tavsif |
|--------|----------|--------|
| `POST` | `/api/upload` | Fayllarni yuklash, tahlilni boshlash |
| `WS`   | `/ws/process/{job_id}` | Real-time tahlil progressi |
| `POST` | `/api/forms/map-existing/{job_id}?form=declaration_create` | Formaga moslashtirish |
| `POST` | `/api/telegram/send-confirmation` | Telegramga tasdiqlash xabari |
| `GET`  | `/api/telegram/status/{token}` | Tasdiq holati (pending/confirmed/rejected) |
| `GET`  | `/health` | Sog'lik tekshiruvi |
| `GET`  | `/docs` | Swagger API hujjatlari |

---

## 7. Bu sessiyada qilingan ishlar / yaxshilanishlar

### Forma o'zgarishlari
- "Jo'natuvchi bojxona posti" → doimiy **"Do'stlik"** (03002).
- Step 1 dan **"Qo'shimcha ma'lumotlar"** bloki olib tashlandi.
- Transport bosqichidan **"Broker ma'lumotlari"** tab olib tashlandi.
- Yuk bosqichidan **"Notarif choralar"** tab olib tashlandi.
- Kafolat tab'idan **"Raqami"** va **"Majburiy sug'urta polisi"** maydonlari olib tashlandi.

### Tezlik
- Har fayl uchun alohida **"tur aniqlash"** Gemini chaqiruvi olib tashlandi (so'rovlar ~2x kamaydi).
- Extraction **parallel** qilindi (`EXTRACT_CONCURRENCY=20`) — barcha sahifa bir to'lqinda.
- Extraction **yengillashtirildi** (raw_text dump olib tashlandi, output 32k→8k token) — har chaqiruv ~2x tez.
- Async event loop bloklanishi tuzatildi (Gemini chaqiruvlari `asyncio.to_thread` ichida).

### Ishonchlilik (Gemini cheklovlari)
- **429 (rate limit):** kalit cooldown'da bo'lsa kod kutib turadi, darhol fail qilmaydi.
- **503 (server band):** har so'rovga **75s timeout**, 503 bo'lsa avtomatik
  **`gemini-2.5-flash-lite`** ga o'tadi (eskirgan `gemini-2.0-flash` ro'yxatdan olindi).

### Telegram tasdiqlash
- To'liq tizim qo'shildi (yuqorida 4-bo'lim) — yuborish, tugmalar, fon poller, status.

---

## 8. Texnik eslatmalar

- **Python 3.12 majburiy** — 3.13/3.14 da `pydantic-core` build xatosi (Rust kerak bo'lib qoladi).
- **Gemini kaliti:** pullik (Tier 1) tavsiya etiladi — bepul kalit kunlik limitga tez urinadi.
- **Bir nechta Gemini kalit** ishlatilsa, `extractor.py` dagi parallel extraction'da `genai` global
  config poyga (race) bo'lishi mumkin — **bitta kalit bilan xavfsiz** (hozirgi holat).
- Telegram poller in-memory ishlaydi — backend qayta ishga tushsa, oldingi pending tokenlar yo'qoladi
  (normal oqimda muammo emas: yuborish→bosish bir necha daqiqada bo'ladi).
- Rasmlarni **alohida JPG** sifatida yuklash PDF'dan tez va aniq (PDF render qilinadi + 10 sahifa limiti).
