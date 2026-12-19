# 🚀 Ishga tushirish qo'llanmasi (Bojxona AI)

Bu loyiha **2 qismdan** iborat:
- **backend** — FastAPI (Python), Gemini AI orqali hujjatlarni o'qiydi va formaga moslashtiradi
- **frontend** — Next.js (React), deklaratsiya formasi va AI yuklash interfeysi

> Loyihani **birinchi marta** ishga tushirayotgan dasturchi uchun aniq qadamlar quyida.

---

## 0. Talablar (bir marta o'rnatiladi)

| Dastur | Versiya | Tekshirish |
|--------|---------|-----------|
| **Python** | **AYNAN 3.12** (3.13/3.14 EMAS!) | `python3.12 --version` |
| **Node.js** | 20+ (22 sinovdan o'tgan) | `node --version` |
| **npm** | 10+ | `npm --version` |

### ⚠️ ENG MUHIM OGOHLANTIRISH — Python versiyasi
Loyiha **Python 3.12** bilan ishlaydi. **3.13 yoki 3.14 ishlatmang** — `pydantic-core` paketi ularda
tayyor wheel'ga ega emas va Rust (cargo) bilan kompilyatsiya qilishga urinib **xato beradi**.

**Python 3.12 o'rnatish:**
```bash
# macOS (Homebrew)
brew install python@3.12

# Ubuntu/Debian
sudo apt update && sudo apt install python3.12 python3.12-venv

# Windows: https://www.python.org/downloads/release/python-3120/ dan o'rnating
```

---

## 1. Backend (port 8765)

```bash
cd backend

# 1-qadam: virtual muhit (AYNAN python3.12 bilan!)
python3.12 -m venv .venv
#   macOS'da agar python3.12 PATH'da bo'lmasa:
#   /opt/homebrew/opt/python@3.12/bin/python3.12 -m venv .venv

# 2-qadam: muhitni faollashtirish
source .venv/bin/activate          # macOS / Linux
# .venv\Scripts\activate           # Windows (PowerShell/CMD)

# 3-qadam: paketlarni o'rnatish
pip install --upgrade pip
pip install -r requirements.txt

# 4-qadam: .env faylini yaratish
cp .env.example .env
#   keyin .env ni ochib GEMINI_API_KEY ni qo'ying (pastga qarang)

# 5-qadam: ishga tushirish
uvicorn app.main:app --host 127.0.0.1 --port 8765
```

✅ Tekshirish: brauzerda <http://localhost:8765/health> → `{"status":"ok"}`
📚 API hujjatlari: <http://localhost:8765/docs>

### `.env` da nimani to'ldirish kerak
`backend/.env` faylida (`.env.example` dan nusxa):
```
GEMINI_API_KEY=AQ.xxxxx...        # ← MAJBURIY: o'z Gemini kalitingiz
```
- Kalitni **Google AI Studio** dan oling: <https://aistudio.google.com/api-keys>
- **TAVSIYA:** billing yoqilgan (pullik, Tier 1) kalit ishlating — bepul kalit kunlik limitga
  tez urinadi (`429 quota exceeded`). Pullik kalit ~1000+ so'rov/daqiqa ko'taradi.
- Telegram token/chat_id allaqachon default qiymatlar bilan keladi (o'zgartirish shart emas).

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
Bu skriptlar avtomatik: Python 3.12 ni topadi, venv yaratadi, paketlarni o'rnatadi va ishga tushiradi.

> macOS xavfsizlik tufayli skriptga ruxsat kerak bo'lsa: `chmod +x start_backend.sh start_frontend.sh`

---

## 4. To'liq ish jarayoni (test qilish)

1. <http://localhost:3000/declarations/new> oching
2. **"Hujjatlarni tashlang"** maydoniga rasmlarni (JPG/PNG) yuklang
   - 💡 Eng tez va aniq: barcha rasmlarni **bir vaqtda, alohida JPG** sifatida tashlang
     (PDF'ga jamlamang — PDF render qilinadi va 10 sahifa bilan cheklangan)
3. AI rasmlarni o'qiydi → forma maydonlari avtomatik to'ladi (~1-2 daqiqa)
4. Pastdagi **"Telegram orqali tasdiqlash"** → **"Tasdiqlashga yuborish"** ni bosing
5. Telegram'da **@unbrackX** xabarni oladi → tugmani bosadi:
   - ✅ Tasdiqlasa → ekranda **"Yuborildi — success"**
   - ❌ Rad etsa → ekranda **"Qaytarildi"**

---

## 5. Tez-tez uchraydigan muammolar

| Muammo | Yechim |
|--------|--------|
| `OSError: Bad CPU type ... cargo` / `pydantic-core` build xatosi | Python 3.14/3.13 ishlatyapsiz. `.venv` ni o'chiring, **python3.12** bilan qayta yarating |
| `operation not permitted: ./start_backend.sh` | `bash start_backend.sh` deb ishga tushiring yoki `chmod +x` bering |
| `429 You exceeded your current quota` | Gemini bepul kvota tugagan. Pullik kalit qo'ying yoki ertagacha kuting |
| `503 high demand` / sekin | Gemini serveri band — kod avtomatik `gemini-2.5-flash-lite` ga o'tadi, biroz kuting |
| Frontend forma to'lmayapti | Backend ishlayotganini (`/health`) va `NEXT_PUBLIC_API_BASE` to'g'riligini tekshiring |
| Telegram xabar kelmayapti | Tasdiqlovchi **botga /start bosgan** bo'lishi shart. Yangi chat_id: `getUpdates` dan oling |
| `port already in use` | Eski jarayonni to'xtating: `pkill -f "uvicorn app.main"` / `pkill -f "next dev"` |

---

## 6. Portlar va manzillar

| Xizmat | Manzil |
|--------|--------|
| Backend API | http://localhost:8765 |
| API hujjatlari (Swagger) | http://localhost:8765/docs |
| Sog'lik tekshiruvi | http://localhost:8765/health |
| Frontend | http://localhost:3000/declarations/new |

Texnik tafsilotlar va arxitektura uchun: **[LOYIHA_HUJJATI.md](LOYIHA_HUJJATI.md)**
