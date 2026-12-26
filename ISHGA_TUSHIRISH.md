# 🚀 Ishga tushirish qo'llanmasi (Bojxona AI)

Bu loyiha **2 qismdan** iborat:
- **backend** — NestJS (Node.js) + Prisma + PostgreSQL, Gemini AI orqali hujjatlarni o'qiydi va formaga moslashtiradi
- **frontend** — Next.js (React), deklaratsiya formasi va AI yuklash interfeysi

> Loyihani **birinchi marta** ishga tushirayotgan dasturchi uchun aniq qadamlar quyida.

---

## 0. Talablar (bir marta o'rnatiladi)

| Dastur | Versiya | Tekshirish |
|--------|---------|-----------|
| **PostgreSQL** | 14+ (yoki Docker) | `psql --version` |
| **Node.js** | 20+ (22 sinovdan o'tgan) | `node --version` |
| **npm** | 10+ | `npm --version` |

---

## 1. Backend (port 8765)

```bash
cd backend

# 1-qadam: paketlar
npm install

# 2-qadam: .env (DATABASE_URL, GEMINI_API_KEY ...)
cp .env.example .env
#   PostgreSQL yo'q bo'lsa: docker compose up -d   (docker-compose.yml tayyor)

# 3-qadam: Prisma client va jadvallar
npx prisma generate
npx prisma migrate deploy

# 4-qadam: ishga tushirish
npm run start:dev            # ishlab chiqish
# npm run build && npm run start:prod   # production
```

✅ Tekshirish: brauzerda <http://localhost:8765/health> → `{"status":"ok"}`
📚 API hujjatlari: <http://localhost:8765/docs>

### `.env` da nimani to'ldirish kerak
`backend/.env` faylida (`.env.example` dan nusxa):
```
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/bojxona_db?schema=public   # ← MAJBURIY
GEMINI_API_KEY=AIza...            # ← MAJBURIY: o'z Gemini kalitingiz (AI Studio)
TELEGRAM_BOT_TOKEN=...            # ← Telegram tasdiqlash uchun (@BotFather dan)
TELEGRAM_CHAT_ID=...              # ← tasdiqlovchining chat_id si
```
- Kalitni **Google AI Studio** dan oling: <https://aistudio.google.com/api-keys>
- **TAVSIYA:** billing yoqilgan (pullik, Tier 1) kalit ishlating — bepul kalit kunlik limitga
  tez urinadi (`429 quota exceeded`). Pullik kalit ~1000+ so'rov/daqiqa ko'taradi.
- Telegram token va chat_id **kodda yo'q** — ularni `.env` ga o'zingiz yozasiz. Ular bo'lmasa, AI to'ldirish
  ishlaydi, faqat Telegram orqali tasdiqlash o'chiq bo'ladi. `.env` faylni hech qachon repoga qo'shmang.

---

## 2. Frontend (port 3000)

```bash
cd frontend

# 1-qadam: paketlar (node_modules o'chirilgan bo'lsa, qaytadan o'rnatiladi)
npm install

# 2-qadam: ishga tushirish (backend manzilini ko'rsatib)
NEXT_PUBLIC_API_BASE=http://localhost:8765 npm run dev
```

✅ Ochish: <http://localhost:3000/declarations/new>

> **Windows'da** `NEXT_PUBLIC_API_BASE=...` ishlamasa, `frontend/.env.local` fayl yarating:
> ```
> NEXT_PUBLIC_API_BASE=http://localhost:8765
> ```
> keyin oddiy `npm run dev` ishlating.

---

## 3. Tez yo'l — tayyor skriptlar (macOS/Linux)

Loyiha ildizida ikkita terminal oching:
```bash
# Terminal 1 — backend
./start_backend.sh

# Terminal 2 — frontend
./start_frontend.sh
```
`start_backend.sh` (Windows: `start_backend.bat`) `backend/` ni ishga tushiradi: paketlarni o'rnatadi, Prisma migratsiyalarini qo'llaydi va serverni yoqadi.

> macOS xavfsizlik tufayli skriptga ruxsat kerak bo'lsa: `chmod +x start_backend.sh start_frontend.sh`

---

## 4. To'liq ish jarayoni (test qilish)

1. <http://localhost:3000/declarations/new> oching
2. **"Hujjatlarni tashlang"** maydoniga rasmlarni (JPG/PNG) yuklang
   - 💡 Eng tez va aniq: barcha rasmlarni **bir vaqtda, alohida JPG** sifatida tashlang
     (PDF'ga jamlamang — PDF render qilinadi va 10 sahifa bilan cheklangan)
3. AI rasmlarni o'qiydi → forma maydonlari avtomatik to'ladi (~1-2 daqiqa)
4. Pastdagi **"Telegram orqali tasdiqlash"** → **"Tasdiqlashga yuborish"** ni bosing
5. Telegram'da tasdiqlovchi (`TELEGRAM_APPROVER_NAME`, standart: **@unbrackX**) xabarni oladi → tugmani bosadi:
   - ✅ Tasdiqlasa → ekranda **"Yuborildi — success"**
   - ❌ Rad etsa → ekranda **"Qaytarildi"**

---

## 5. Tez-tez uchraydigan muammolar

| Muammo | Yechim |
|--------|--------|
| `Can't reach database server` / `P1001` | PostgreSQL ishlamayapti yoki `DATABASE_URL` noto'g'ri |
| `@prisma/client did not initialize yet` | `npx prisma generate` ni ishga tushiring |
| `operation not permitted: ./start_backend.sh` | `bash start_backend.sh` deb ishga tushiring yoki `chmod +x` bering |
| `429 You exceeded your current quota` | Gemini bepul kvota tugagan. Pullik kalit qo'ying yoki ertagacha kuting |
| `503 high demand` / sekin | Gemini serveri band — kod avtomatik `gemini-3.5-flash` ga o'tadi, biroz kuting |
| Frontend forma to'lmayapti | Backend ishlayotganini (`/health`) va `NEXT_PUBLIC_API_BASE` to'g'riligini tekshiring |
| Telegram xabar kelmayapti | Tasdiqlovchi **botga /start bosgan** bo'lishi shart. Yangi chat_id: `getUpdates` dan oling |
| `port already in use` | Eski jarayonni to'xtating: `pkill -f "nest start"` / `pkill -f "next dev"` |

---

## 6. Portlar va manzillar

| Xizmat | Manzil |
|--------|--------|
| Backend API | http://localhost:8765 |
| API hujjatlari (Swagger) | http://localhost:8765/docs |
| Sog'lik tekshiruvi | http://localhost:8765/health |
| Frontend | http://localhost:3000/declarations/new |

Texnik tafsilotlar va arxitektura uchun: **[LOYIHA_HUJJATI.md](LOYIHA_HUJJATI.md)**
