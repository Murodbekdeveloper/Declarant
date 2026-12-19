# Bojxona AI — Node.js backend (NestJS + Prisma + PostgreSQL)

Python (FastAPI) backend'ning to'liq Node.js'dagi nusxasi. API, WebSocket eventlari va JSON
javoblari **1:1 bir xil** — frontend (`NEXT_PUBLIC_API_BASE=http://localhost:8765`) hech qanday
o'zgarishsiz ishlaydi.

## Tez boshlash

```bash
cd backendnode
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
| POST | `/api/telegram/send-confirmation` | `{ form_fields, goods }` → `{ token }` |
| GET | `/api/telegram/status/:token` | `pending \| confirmed \| rejected \| unknown` |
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
prisma/schema.prisma          `documents` jadvali
```

`gemini/prompts.constants.ts`, `forms/mapping-prompt.constant.ts`, `forms/form-schemas.data.ts` —
Python fayllaridan avtomatik ko'chirilgan va Python qiymatlari bilan bayt-ma-bayt solishtirib tekshirilgan.

## Python versiyadan farqlar (yaxshilanishlar)

- Ishlov xatosi bo'lsa hujjat DB'da `FAILED` + `error_message` bilan belgilanadi (Python'da `PROCESSING` da qolib ketardi).
- `DELETE /api/documents/:id` fayllarni ham o'chiradi (Python'da `doc.file_path` xatosi tufayli o'chmasdi).
- Har Gemini kaliti uchun alohida klient — bir nechta kalit parallel ishlatilganda race yo'q.
- Telegram bot token/chat_id kodda emas, faqat `.env` da.
