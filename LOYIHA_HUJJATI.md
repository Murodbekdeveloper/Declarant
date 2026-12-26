# 📖 Loyiha hujjati — Bojxona AI deklaratsiya yordamchisi

Bu hujjat loyihaning **qanday ishlashini**, **arxitekturasini** va **texnik qarorlarni** tushuntiradi.
Ishga tushirish uchun: **[ISHGA_TUSHIRISH.md](ISHGA_TUSHIRISH.md)**.

> **Backend:** `backend/` — NestJS + Prisma + PostgreSQL. Dastlab Python (FastAPI) da yozilgan, keyin
> Node.js'ga ko'chirilgan; endpointlar, promptlar va mantiq saqlangan.
> `declarations` moduli Telegram'ga yuborilgan deklaratsiyalar va qoralamalarni saqlaydi; "Yuborilgan
> deklaratsiyalar", "E-kontrakt", "Yuk operatsiyalari", "TIF ishtirokchilari" bo'limlari shu ma'lumotdan quriladi.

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
│  Frontend   │ ────────────────► │              Backend (NestJS)         │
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

- **Ma'lumotlar bazasi:** PostgreSQL (Prisma) — `documents`, `declarations`, `attachments` jadvallari.
  Jadvallar `npx prisma migrate deploy` bilan yaratiladi (`backend/prisma/migrations/`).
- **Fayllar:** `backend/uploads/YYYY/MM/` ichida saqlanadi (repoga kirmaydi).

---

## 3. To'liq ish jarayoni (pipeline)

### 3.1. Yuklash (`POST /api/upload`)
- Frontend bir nechta rasmni yuboradi → backend saqlaydi, `job_id` qaytaradi.
- Darhol javob qaytadi; tahlil **fon vazifasida** (`processDocument`) boshlanadi.
- Frontend `/ws/process/{job_id}` **WebSocket** orqali real-time progressni oladi.

### 3.2. Tahlil / extraction ([extractor.service.ts](backend/src/extraction/extractor.service.ts))
- Har bir fayl sahifalarga bo'linadi ([page-splitter.service.ts](backend/src/pages/page-splitter.service.ts)).
- **Barcha sahifalar PARALLEL** (concurrency=20) Gemini'ga yuboriladi — ketma-ket emas.
- Har sahifa GENERIC universal prompt bilan o'qiladi ([prompts.ts](backend/src/gemini/prompts.ts)) →
  strukturalangan JSON (raqamlar, sanalar, ismlar, identifikatorlar).
- Natija bazaga saqlanadi.

### 3.3. Formaga moslashtirish / mapping ([mapping-engine.service.ts](backend/src/forms/mapping-engine.service.ts))
- `POST /api/forms/map-existing/{job_id}` chaqiriladi.
- Gemini'ga **extracted data + asl rasmlar** (8 tagacha) yuboriladi.
- Gemini bojxona forma sxemasiga ([form-schemas.data.ts](backend/src/forms/form-schemas.data.ts)) qarab
  har maydonni to'ldiradi va **select'larga to'g'ri kodni** tanlaydi
  (masalan davlat: `156=Xitoy`, valyuta: `840=USD`, transport: `20=Yuk mashina`).
- Natija: `form_fields` + `field_metadata` (qaysi maydon qaysi fayldan, ishonch darajasi).

### 3.4. Forma to'lishi (frontend)
- `applyMapping()` ([form-store.tsx](frontend/src/lib/form-store.tsx)) maydonlarni to'ldiradi.
- Foydalanuvchi qo'lda tahrirlashi mumkin (auto_filled belgisi o'chadi).

### 3.5. Telegram tasdiqlash ([telegram.service.ts](backend/src/telegram/telegram.service.ts))
- Pastga qarang (4-bo'lim).

---

## 4. Telegram tasdiqlash tizimi (muhim)

**Maqsad:** jarayon oxirida barcha forma ma'lumotlari tasdiqlovchiga (`TELEGRAM_APPROVER_NAME`, standart
**@unbrackX**) yuboriladi, u tasdiqlaydi/rad etadi, natija ekranda ko'rinadi.

**Oqim:**
1. Frontend **"Tasdiqlashga yuborish"** → `POST /api/telegram/send-confirmation` (forma maydonlari + tovarlar).
2. Backend deklaratsiyani bazaga (`PENDING_CONFIRMATION`) saqlaydi va xabarni chiroyli formatda
   `TELEGRAM_BOT_TOKEN` boti orqali `TELEGRAM_CHAT_ID` ga yuboradi (ikkalasi `backend/.env` da) —
   ostida **✅ Tasdiqlayman / ❌ Rad etaman** inline tugmalari. `token` va deklaratsiya raqami qaytadi.
3. **Bitta fon-poller** (`getUpdates` long-polling) tugma bosilishini kuzatadi.
4. Frontend har 2 soniyada `GET /api/telegram/status/{token}` so'rab turadi.
5. Tugma bosilganda:
   - poller qarorni xotirada va bazada saqlaydi (`CONFIRMED`/`REJECTED`)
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

### Backend (`backend/src/`)
| Fayl | Vazifasi |
|------|----------|
| `main.ts`, `app.controller.ts` | NestJS ilova: CORS, ValidationPipe, Swagger, `/health`, `/api/gemini-status` |
| `upload/upload.controller.ts` | `POST /api/upload` — fayl yuklash + tahlil boshlash |
| `forms/forms.controller.ts` | `POST /api/forms/map-existing/:jobId` — formaga moslashtirish |
| `websocket/ws-manager.service.ts` | `/ws/process/:jobId` — real-time progress WebSocket |
| `telegram/` | `/api/telegram/*` — Telegram bot: yuborish + fon poller |
| `declarations/` | Deklaratsiyalar, qoralamalar, ro'yxat bo'limlari (`/api/declarations`, `/api/contracts` ...) |
| `attachments/` | Deklaratsiyaga biriktirilgan fayllar (`/api/attachments`) |
| `fx/fx.controller.ts` | `/api/fx-rates` — cbu.uz valyuta kurslari |
| `extraction/extractor.service.ts` | Fon tahlil — **parallel** extraction, WS progress; `merger.ts` — natijalarni birlashtirish |
| `gemini/gemini.service.ts` | Gemini extract chaqiruvlari (yengil, tez) |
| `gemini/gemini-client.service.ts` | Multi-key + multi-model rotation, 429/503 chidamlilik, timeout |
| `forms/mapping-engine.service.ts` | Extracted data + rasmlar → forma maydonlari |
| `gemini/prompts.ts`, `gemini/prompts.constants.ts` | Gemini promptlari (GENERIC universal + tur-aniq) |
| `forms/form-schemas.data.ts` | Bojxona forma sxemasi (maydonlar, select kodlari) |
| `pages/page-splitter.service.ts` | PDF→rasm render, JPG ochish |
| `prisma/`, `storage/` | Baza klienti (Prisma), fayl saqlash |
| `../prisma/schema.prisma` | Baza sxemasi (`documents`, `declarations`, `attachments`) |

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
| `GET/POST` | `/api/declarations` | Deklaratsiyalar ro'yxati / yangi qoralama |
| `GET/PUT/DELETE` | `/api/declarations/{id}` | Bitta deklaratsiya: ko'rish / saqlash / o'chirish |
| `GET`  | `/api/participants`, `/api/cargo-operations`, `/api/contracts` | Ro'yxat bo'limlari |
| `POST` | `/api/attachments?declaration_id=` | Qo'shimcha hujjat fayli yuklash |
| `GET`  | `/api/fx-rates` | Valyuta kurslari (cbu.uz) |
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

### Ishonchlilik (Gemini cheklovlari)
- **Model:** asosiy — **`gemini-3.1-pro-preview`** (`GEMINI_MODEL`), zaxira —
  `gemini-3.5-flash`, `gemini-3.5-flash-lite` (`GEMINI_FALLBACK_MODELS`). Pro'ning bepul tarifi yo'q —
  Billing yoqilmagan bo'lsa, kod avtomatik Flash'ga o'tadi.
- **429 (rate limit):** kalit faqat **shu model uchun** cooldown'ga tushadi (kvotalar har model uchun
  alohida), boshqa modellar shu kalit bilan ishlashda davom etadi.
- **503 (server band) / timeout:** har so'rovga **180s timeout** (`GEMINI_TIMEOUT_SECONDS`),
  keyin navbatdagi zaxira modelga o'tadi.

### Telegram tasdiqlash
- To'liq tizim qo'shildi (yuqorida 4-bo'lim) — yuborish, tugmalar, fon poller, status.

---

## 8. Texnik eslatmalar

- **Node.js 20+** va **PostgreSQL 14+** kerak.
- **Gemini kaliti:** pullik (Tier 1) tavsiya etiladi — bepul kalit kunlik limitga tez urinadi.
- **Bir nechta Gemini kalit** (`GEMINI_API_KEYS_BACKUP`) xavfsiz: har kalit uchun alohida klient yaratiladi,
  parallel extraction'da poyga (race) bo'lmaydi.
- Telegram qarorlari bazada (`declarations` jadvali) saqlanadi — backend qayta ishga tushsa ham holat
  yo'qolmaydi, kutilayotgan deklaratsiya so'ralganda poller qayta yoqiladi.
- **Maxfiy kalitlar** (Gemini, Telegram, `DATABASE_URL`) faqat `backend/.env` da turadi — bu fayl repoga kirmaydi.
- Rasmlarni **alohida JPG** sifatida yuklash PDF'dan tez va aniq (PDF render qilinadi + 10 sahifa limiti).

---

## Tillar (o'zbek / rus / ingliz)

- Til yuqori paneldagi tugma orqali tanlanadi (🇺🇿 O'z / 🇷🇺 Ру / 🇬🇧 En) va `lang` cookie'sida saqlanadi;
  URL'lar o'zgarmaydi. Server ham shu cookie'ni o'qiydi (sahifa sarlavhalari, 404, `<html lang>`).
- Kod: `frontend/src/i18n/` — `config.ts` (tillar), `translate.ts`, `i18n-provider.tsx` (`useT()`),
  `server.ts` (`getT()`, `pageTitle()`), lug'atlar: `dictionaries/ru.ts`, `dictionaries/en.ts`.
- Komponentlarda matn **o'zbekcha** yoziladi va `t("...")` bilan o'raladi; lug'atdagi kalit — shu o'zbekcha
  matn. Tarjima topilmasa o'zbekcha ko'rinadi. O'zgaruvchilar: `t("{n} ta fayl", { n: 3 })`.
- Yangi matn qo'shgach: `cd frontend && npm run i18n:check` — lug'atlarda yo'q matnlarni ko'rsatadi.
- Tarjima qilinmaydi: foydalanuvchi/AI kiritgan ma'lumotlar (nomlar, raqamlar) va backend xato matnlari.

