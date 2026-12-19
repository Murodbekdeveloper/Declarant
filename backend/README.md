# Bojxona — Hujjat tahlili AI backend

Bojxona hujjatlarini (Deklaratsiya, Invoice, Packing List, CMR) **Google Gemini Vision** orqali avtomatik tahlil qilib, strukturalangan ma'lumotlarni frontend'ga uzatadigan FastAPI backend.

## 🏗️ Arxitektura

```
Frontend            Backend (FastAPI)              AI
   │                       │                        │
   │ 1. POST /api/upload   │                        │
   │ (file + doc_type?)    │                        │
   ├──────────────────────▶│                        │
   │                       │ Disk'ga saqla          │
   │                       │ DB record yarat        │
   │  {job_id, ws_url}     │                        │
   │◀──────────────────────┤                        │
   │                       │                        │
   │ 2. WS /ws/process/    │  Background task       │
   │     {job_id}          │                        │
   ├──────────────────────▶│                        │
   │                       │ Gemini Vision ──────▶  │
   │                       │ (detect type)          │
   │  PROGRESS 25%         │                        │
   │◀──────────────────────┤                        │
   │  PROGRESS 60%         │ Gemini Vision ──────▶  │
   │◀──────────────────────┤ (extract data)         │
   │  COMPLETED            │ DB ga JSON saqla       │
   │  + data (JSON)        │                        │
   │◀──────────────────────┤                        │
```

## 📦 Stack

- **FastAPI** — REST + WebSocket
- **PostgreSQL** — hujjatlar va metadata (docker-compose)
- **Gemini 1.5 Flash** — Vision OCR + structured extraction
- **SQLAlchemy** + **Alembic** — ORM
- **Pillow** — image processing
- **pypdfium2** — PDF → image (BSD-3, system deps yo'q)

## 📄 Qo'llab-quvvatlanadigan formatlar

| Format | Holat |
|---|---|
| JPG / JPEG / PNG / WebP / BMP | ✅ |
| **PDF (single page)** | ✅ |
| **PDF (multi-page)** | ✅ Barcha sahifalar Gemini'ga birgalikda yuboriladi (max 10 sahifa) |

## 🌍 Qo'llab-quvvatlanadigan tillar (15+)

Hujjatlar har qanday tilda bo'lishi mumkin — AI avtomatik aniqlaydi va kalit so'zlarni
mapping qiladi:

| Til | Misol |
|---|---|
| 🇺🇿 O'zbek (lotin/kirill) | "Юборувчи", "Sotuvchi", "Жами" |
| 🇷🇺 Rus | "Отправитель", "Получатель", "Сумма" |
| 🇬🇧 Ingliz | "Sender", "Receiver", "Total" |
| 🇨🇳 Xitoy | "发件人", "收件人", "总计" |
| 🇹🇷 Turk | "Gönderici", "Alıcı", "Toplam" |
| 🇩🇪 Nemis | "Absender", "Empfänger", "Gesamt" |
| 🇫🇷 Fransuz, 🇮🇹 Italyan, 🇪🇸 Ispan | EU savdolari |
| 🇸🇦 Arab, 🇮🇷 Fors | Yaqin Sharq |
| 🇰🇷 Koreys, 🇯🇵 Yapon | Sharqiy Osiyo |
| 🇰🇿 Qozoq, 🇰🇬 Qirg'iz | CIS |

To'liq ro'yxat: `GET /api/supported-languages`

## 🚀 Ishga tushirish

### 1. Dependency'lar
```bash
cd "/home/xous/Downloads/Telegram Desktop/fuck/bojxona"
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Postgres ishga tushirish
```bash
docker compose up -d
docker compose logs -f postgres   # tekshirish
```

### 3. `.env` yaratish
```bash
cp .env.example .env
# .env ichida GEMINI_API_KEY ni qo'shish
nano .env
```

Gemini API key: https://aistudio.google.com/apikey (bepul)

### 4. Backend ishga tushirish
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

OpenAPI docs: http://localhost:8000/docs

## 📡 API

### POST `/api/upload`
**Multipart form:**
- `file` (required) — image (`image/*`) yoki PDF (`application/pdf`)
- `document_type` (optional) — `DEKLARATSIYA` | `INVOICE` | `PACKING_LIST` | `CMR`. Berilmasa AI o'zi aniqlaydi.

**PDF eslatma:** ko'p sahifali PDF Gemini'ga BIRGALIKDA yuboriladi, items[] yoki packages[] barcha sahifalardan birlashtirilib qaytadi.

**Response:**
```json
{
  "job_id": "abc123...",
  "document_id": "uuid",
  "websocket_url": "/ws/process/abc123...",
  "status": "PENDING"
}
```

### WebSocket `/ws/process/{job_id}`
Frontend ulanadi va eventlarni oladi:

```json
{
  "type": "STATUS_UPDATE",
  "job_id": "...",
  "status": "PROCESSING",
  "progress_percent": 10,
  "message": "Rasm yuklanmoqda..."
}
```

```json
{
  "type": "PROGRESS",
  "job_id": "...",
  "progress_percent": 60,
  "message": "INVOICE ma'lumotlari chiqarilmoqda..."
}
```

```json
{
  "type": "COMPLETED",
  "job_id": "...",
  "status": "COMPLETED",
  "progress_percent": 100,
  "data": {
    "document_id": "uuid",
    "document_type": "INVOICE",
    "extracted_data": { "invoice_number": "...", ... },
    "processing_ms": 3450,
    "tokens_used": 1820
  }
}
```

```json
{
  "type": "FAILED",
  "job_id": "...",
  "status": "FAILED",
  "error": "..."
}
```

### GET `/api/documents`
Barcha hujjatlar ro'yxati. Filter: `?status=COMPLETED&document_type=INVOICE`

### GET `/api/documents/{document_id}`
Bitta hujjat to'liq ma'lumotlari.

### GET `/api/documents/by-job/{job_id}`
Job ID bo'yicha topish.

### DELETE `/api/documents/{document_id}`
Hujjatni o'chirish (fayl + DB record).

## 🧪 Test (curl)

```bash
# JPG / PNG upload
curl -X POST http://localhost:8000/api/upload \
  -F "file=@invoice.jpg" \
  -F "document_type=INVOICE"

# PDF upload (multi-page qo'llab-quvvatlanadi)
curl -X POST http://localhost:8000/api/upload \
  -F "file=@deklaratsiya.pdf" \
  -F "document_type=DEKLARATSIYA"

# Response: { "job_id": "abc...", "websocket_url": "/ws/process/abc..." }

# WS test (wscat orqali)
wscat -c ws://localhost:8000/ws/process/abc...
```

## 📂 Tuzilma

```
bojxona/
├── app/
│   ├── main.py              # FastAPI entry
│   ├── config.py            # Pydantic settings
│   ├── database.py          # SQLAlchemy
│   ├── models.py            # Document model
│   ├── schemas.py           # Pydantic schemas
│   ├── storage.py           # File operations
│   ├── prompts.py           # 4 ta doc turi uchun Gemini promptlar
│   ├── gemini_service.py    # Gemini Vision wrapper
│   ├── extractor.py         # Background orchestrator
│   ├── websocket_manager.py # WS connection manager
│   └── api/
│       ├── upload.py
│       ├── documents.py
│       └── ws.py
├── uploads/                 # Saqlanadigan fayllar (YYYY/MM/uuid.ext)
├── docker-compose.yml       # PostgreSQL
├── requirements.txt
├── .env.example
└── README.md
```

## 📋 Hujjat turlari va chiqariladigan maydonlar

Har bir hujjat schema'si **TO'LIQ** — har bir mavjud maydon olinadi. Schema'da bo'lmagan
ma'lumotlar `additional_fields` ga, muhrlar `stamps_and_signatures` ga, qo'l yozuvi
`handwritten_notes` ga, asl matn `raw_text` ga yoziladi (safety net).

### Har hujjatda kafolatlangan `_meta`:
```json
{
  "source_language": "ru",
  "detected_languages": ["ru", "en"],
  "confidence_overall": "high|medium|low",
  "page_count": 3,
  "has_handwritten": false,
  "has_stamp": true,
  "is_scan_or_photo": "scan|photo|digital",
  "notes": null
}
```

### DEKLARATSIYA (50+ maydon)
`document_number`, `mrn`, `regime`, `customs_office`, `sender/receiver/declarant/financial_responsible` (INN, KPP, OGRN, manzil, asl til), `trade_terms` (Incoterms), `transport` (container, vehicle), `currency` (exchange_rate), `total_invoice_value`, `total_customs_value_uzs`, `total_duty/vat/excise_uzs`, `goods[]` (HS code, country_of_origin, manufacturer, trademark, weight, package, customs_value, duty, vat, excise, preferences, certificates), `attached_documents[]`

### INVOICE (60+ maydon)
`invoice_number`, `contract_number`, `po_number`, `seller/buyer` (legal_form, INN, KPP, OGRN, bank, SWIFT, correspondent), `ship_to`, `items[]` (sku, hs_code, manufacturer, model, qty, unit_price, discount, total), `subtotal`, `vat`, `shipping_cost`, `insurance_cost`, `total_amount`, `total_in_words`, `payment_terms` (TT/LC/CAD), `delivery_terms` (Incoterms 2020), `country_of_origin/destination`, totals

### PACKING_LIST (40+ maydon)
`packing_list_number`, `related_invoice`, `transport_info` (container, vessel, flight), `packages[]` (marks, type, qty, gross/net/tare weight, dimensions LxWxH, volume), `summary_by_product`, `special_instructions`, totals

### CMR (25 standart qator + qo'shimcha)
`cmr_number`, `line_1_sender`...`line_24_signature_receiver`, `goods[]` (line 6-12), `vehicle` (truck/trailer plate, country), `driver`, `additional_documents`, signatures + stamps

To'liq schema'lar: `app/prompts.py` (709 qator, ~38000 char promptlar)

## 💡 Eslatmalar

1. **.env ga API key qo'shish kerak** — `GEMINI_API_KEY=...` (https://aistudio.google.com/apikey)
2. **PDF support** — `pypdfium2` orqali (pure Python, system deps yo'q). Max 10 sahifa default, `.env` `MAX_PDF_PAGES` orqali oshirsa bo'ladi.
3. **PDF rendering DPI** — default 200 DPI (text aniq), `.env` `PDF_RENDER_DPI` orqali sozlanadi.
4. **PostgreSQL** birinchi marta ishga tushirilganda tables avtomatik yaratiladi (`init_db()` lifespan'da)
5. **Frontend uchun CORS** — `localhost:3000` va `localhost:5173` ochiq (.env'da o'zgartirish mumkin)
