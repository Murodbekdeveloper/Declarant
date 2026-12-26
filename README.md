# Bojxona Hujjat Tahlil AI

Bojxona deklaratsiyasi uchun **AI tomonidan avtomatik to'ldiriladigan** veb-loyiha.

Foydalanuvchi CMR, Invoice, Packing List, Pasport, Tex passport va h.k. hujjatlarni
yuklaydi → AI rasmni o'qib, **forma maydonlarini avtomatik to'ldiradi**.

---

## 📂 Loyiha tuzilmasi

```
bojxona_ai_loyiha/
├── backend/          # NestJS + Prisma + PostgreSQL + Gemini AI
│   ├── src/          # TypeScript kod (modullar: upload, documents, forms, telegram, declarations...)
│   ├── prisma/       # schema.prisma + migratsiyalar
│   ├── .env          # DATABASE_URL, API keys + sozlamalar (repoga kirmaydi)
│   └── README.md
│
├── frontend/         # Next.js 16 + Tailwind + shadcn/ui
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   │   └── wizard/
│   │   │       └── ai-upload.tsx    ← AI Upload widget
│   │   └── lib/
│   │       ├── form-store.tsx       ← React Context (form state)
│   │       └── api.ts                ← Backend client
│   └── package.json
│
└── README.md         # SHU FAYL — ishga tushirish bo'yicha
```

---

## 🚀 Ishga tushirish (zudlik bilan)

### 1. Backend (terminal 1) — `backend/`

PostgreSQL kerak (`docker compose up -d` — `backend/docker-compose.yml`, yoki o'zingizniki).

```bash
cd backend
npm install
cp .env.example .env          # DATABASE_URL va GEMINI_API_KEY ni to'ldiring
npx prisma generate
npx prisma migrate deploy     # jadvallarni yaratish
npm run start:dev             # yoki: npm run build && npm run start:prod
```

Yoki loyiha ildizidan: `./start_backend.sh` (Windows: `start_backend.bat`).

✅ Backend ishladi: http://localhost:8765
📚 API docs: http://localhost:8765/docs

### 2. Frontend (terminal 2)

```bash
cd frontend

# Paketlar o'rnatish (bir marta)
npm install

# Backend URL'ni belgilang (.env.local yarating)
echo "NEXT_PUBLIC_API_BASE=http://localhost:8765" > .env.local

# Ishga tushirish
npm run dev
```

✅ Frontend ishladi: http://localhost:3000
🎯 Deklaratsiya sahifasi: **http://localhost:3000/declarations/new**

Bo'limlar: `/declarations/create`, `/declarations/sent/{avto|temir-yol|...}`, `/e-arxiv`,
`/e-kontrakt`, `/yuk-operatsiyalari`, `/tif-ishtirokchilari`.

---

## 🎬 Foydalanish

1. Brauzerda oching: `http://localhost:3000/declarations/new`
2. Yuqorida **"AI orqali avtomatik to'ldirish"** kartasi ko'rinadi
3. Hujjatlarni tashlang (CMR + Invoice + Passport + Tex passport — bir nechta fayl)
4. **"AI bilan tahlil qilish"** tugmasini bos
5. Progress ko'rsatkichini kuzating (3-5 daqiqa)
6. Forma maydonlari **AVTOMATIK** to'ldiriladi:
   - 🟢 Yashil border + ✨ = AI to'ldirgan
   - ⬜ Oddiy = bo'sh (qo'lda kiritish)
7. Kerakli o'zgartirishlar qilish, so'ng Submit tugmasi (oxirgi qadam)

---

## 🔑 API Key sozlash

Gemini kalitlari `backend/.env` faylida (`GEMINI_API_KEY` + `GEMINI_API_KEYS_BACKUP`).
Yaroqsiz/limitga urilgan kalitlar avtomatik o'tkazib yuboriladi.

Yangi key olish: https://aistudio.google.com/apikey

```bash
# backend/.env
GEMINI_API_KEY=AIzaSy...your_main_key
GEMINI_API_KEYS_BACKUP=key2,key3,key4
GEMINI_MODEL=gemini-3.1-pro-preview
```

**Free Tier**: 20 req/kun har key uchun. Loyihada **4 ta key + 4 ta model** rotation ishlatadi (avtomatik). Agar barchasi tugasa, pulli planga o'tish kerak (~$0.0025/hujjat).

---

## 🏗️ Texnik tafsilotlar

### Backend (`backend/`, Node.js 20+)
- **NestJS 11** — REST + WebSocket (`/ws/process/{job_id}`), Swagger `/docs`
- **Prisma 6 + PostgreSQL** — `documents`, `declarations` va `attachments` jadvallari
- **Google Gemini (@google/genai)** — Vision OCR + structured extraction
- **pdfjs-dist + @napi-rs/canvas + sharp** — PDF/rasm → JPEG sahifalar
- **Multi-key rotation** — 429/401 da avtomatik boshqa key'ga o'tadi

### Frontend (Next.js 16)
- **React 19** + **TypeScript**
- **Tailwind CSS** + **shadcn/ui**
- **React Context** form state management
- **WebSocket** real-time progress
- **AI auto-fill** semantic mapping bilan

### AI Pipeline
```
1. Upload (bir nechta fayl)
2. PDF → sahifalar (har sahifa rasm)
3. Type detection (DEKLARATSIYA/INVOICE/PACKING_LIST/CMR/GENERIC)
4. Page-by-page extraction (sequential, har sahifa alohida)
5. Smart merge (items birlashtirish, totals)
6. Semantic mapping → Forma maydonlariga (rasmlar ham qarayapti)
7. Frontend formaning maydonlari avtomatik to'ladi
```

---

## 📊 Aniqlik

So'ngi test (CMR + Invoice + Passport bilan):
- ✅ Kritik maydonlar: **100%** (16/16)
- ✅ Tovarlar (HS, qty, summa): **100%**
- ✅ Umumiy maydonlar: 67% (qolgani — hujjatda yo'q ma'lumotlar)

---

## ⚙️ Konfiguratsiya

### Backend (`backend/.env`)
```
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-3.1-pro-preview
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/bojxona_db?schema=public
APP_HOST=0.0.0.0
APP_PORT=8765
MAX_FILE_SIZE_MB=20
MAX_PDF_PAGES=10
CORS_ORIGINS=http://localhost:3000
TELEGRAM_BOT_TOKEN=...
TELEGRAM_CHAT_ID=...
```

### Frontend (`frontend/.env.local`)
```
NEXT_PUBLIC_API_BASE=http://localhost:8765
```

---

## 🐛 Muammolar

**1. "Cannot find module 'next'"**
```bash
cd frontend && npm install
```

**2. "GEMINI_API_KEY o'rnatilmagan"**
- `backend/.env` faylda key borligini tekshiring

**3. Mapping juda sekin (90+ sek)**
- Bu normal — AI rasmlarni ham ko'rib chiqyapti (100% aniqlik uchun)
- Tezroq kerak bo'lsa `backend/src/forms/mapping-engine.service.ts` da rasmlarni o'chirish mumkin

**4. CORS xato**
- `backend/.env` da `CORS_ORIGINS` ga frontend manzilini qo'shing

---

## 📞 Ko'mak

API endpointlar: http://localhost:8765/docs (Swagger UI)
Gemini key holatini ko'rish: http://localhost:8765/api/gemini-status

---

**Loyiha tuzilmasi va ishga tushirish — shu README'da to'liq tushuntirilgan.**
