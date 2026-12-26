# Bojxona AI — Node.js backend (NestJS + Prisma + PostgreSQL)

Loyihaning backendi. Dastlab Python (FastAPI) da yozilgan, keyin Node.js'ga ko'chirilgan: API,
WebSocket eventlari va JSON javoblari eski versiya bilan bir xil saqlangan. Frontend
`NEXT_PUBLIC_API_BASE=http://localhost:8765` orqali ulanadi.

## Tez boshlash

```bash
cd backend
npm install
cp .env.example .env          # .env allaqachon bor bo'lsa, shart emas
# .env ichida DATABASE_URL, GEMINI_API_KEY, TELEGRAM_* ni moslang

npx prisma generate           # Prisma klientini yaratish
npx prisma migrate deploy     # jadvallarni bazada yaratish (yoki: npm run prisma:migrate)

npm run start:dev             # dev (watch) rejim
# yoki
npm run build && npm run start:prod
```

Server: `http://localhost:8765` · Swagger: `http://localhost:8765/docs` · Demo UI: `http://localhost:8765/`

### Ma'lumotlar bazasi

`DATABASE_URL` formati: `postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public`

Postgres yo'q bo'lsa: `docker compose up -d` (user `bojxona`, parol `bojxona_pwd`, db `bojxona_db`).
Bazani yaratish: `createdb bojxona_db` (yoki `psql -c "create database bojxona_db"`).

## Endpointlar

| Metod | Yo'l | Tavsif |
|---|---|---|
| POST | `/api/upload` | multipart `files[]` (≤20, JPG/PNG/WEBP/TIFF/BMP/PDF), ixtiyoriy `document_type` |
| WS | `/ws/process/:jobId` | progress eventlari (oddiy WebSocket, `ping` → `pong`) |
| GET | `/api/documents` | ro'yxat (`skip`, `limit≤200`, `status`, `document_type`) |
| GET | `/api/documents/:id` | bitta hujjat |
| GET | `/api/documents/by-job/:jobId` | job bo'yicha |
| DELETE | `/api/documents/:id` | o'chirish (fayllari bilan) |
| GET | `/api/forms` | formalar ro'yxati |
| GET | `/api/form-schema/:formName` | forma schema'si |
| POST | `/api/forms/map-existing/:jobId?form=declaration_create` | AI forma mapping |
| POST | `/api/telegram/send-confirmation` | `{ form_fields, goods }` → `{ token, declaration_id, declaration_number }` |
| GET | `/api/telegram/status/:token` | `pending \| confirmed \| rejected \| unknown` |
| GET | `/api/telegram/info` | Telegram sozlanganmi + tasdiqlovchi nomi |
| GET | `/api/declarations` | yuborilgan deklaratsiyalar ro'yxati |
| GET | `/api/declarations/stats` | bo'lim va holat bo'yicha sonlar |
| POST | `/api/declarations` | yangi qoralama (DRAFT) yaratish |
| PUT | `/api/declarations/:id` | qoralamani saqlash (faqat `DRAFT` yoki `REJECTED`) |
| GET / DELETE | `/api/declarations/:id` | bitta deklaratsiya / o'chirish |
| GET | `/api/participants`, `/api/cargo-operations`, `/api/contracts` | TIF ishtirokchilari, yuk operatsiyalari, e-kontrakt (deklaratsiyalardan) |
| POST | `/api/attachments?declaration_id=` | qo'shimcha hujjat fayli yuklash (multipart `file`) |
| GET | `/api/attachments/:id/download` | faylni yuklab olish |
| DELETE | `/api/attachments/:id` | faylni o'chirish |
| GET | `/api/fx-rates` | Markaziy bank (cbu.uz) valyuta kurslari, 1 soat keshlanadi |
| GET | `/health`, `/api/info`, `/api/gemini-status`, `/api/supported-languages`, `/api/document-types` | yordamchi |

Xatolar FastAPI formatida: `{ "detail": "..." }`.

## Tuzilma

```
src/
  main.ts                     bootstrap: CORS, ValidationPipe, Swagger, static
  app.controller.ts           /, /health, /api/info, /api/gemini-status, ...
  config/                     .env sozlamalari (AppConfigService)
  prisma/                     PrismaService
  storage/                    uploads/YYYY/MM/<uuid>.<ext>
  pages/                      PDF → sahifa rasmlari (pdfjs + @napi-rs/canvas), rasm → JPEG (sharp)
  gemini/                     key+model rotatsiyali klient, extract, promptlar
  extraction/                 orkestrator (parallel sahifa tahlili) + merger
  websocket/                  /ws/process/:jobId menejeri (buferlash bilan)
  upload/ documents/ forms/ telegram/   API modullari
  declarations/               deklaratsiyalar, qoralamalar, ro'yxat bo'limlari
  attachments/                deklaratsiyaga biriktirilgan fayllar
  fx/                         cbu.uz valyuta kurslari
prisma/schema.prisma          `documents`, `declarations`, `attachments` jadvallari
```

`gemini/prompts.constants.ts`, `forms/mapping-prompt.constant.ts`, `forms/form-schemas.data.ts` —
Python fayllaridan avtomatik ko'chirilgan va Python qiymatlari bilan bayt-ma-bayt solishtirib tekshirilgan.

## Python versiyadan farqlar (yaxshilanishlar)

- Ishlov xatosi bo'lsa hujjat DB'da `FAILED` + `error_message` bilan belgilanadi (Python'da `PROCESSING` da qolib ketardi).
- `DELETE /api/documents/:id` fayllarni ham o'chiradi (Python'da `doc.file_path` xatosi tufayli o'chmasdi).
- Har Gemini kaliti uchun alohida klient — bir nechta kalit parallel ishlatilganda race yo'q.
- Telegram bot token/chat_id kodda emas, faqat `.env` da.
