#!/bin/bash
# Backend ishga tushirish skripti (Linux/Mac)
# Loyiha backendi: backend/ (NestJS + Prisma + PostgreSQL).
set -e
cd "$(dirname "$0")/backend"

command -v node >/dev/null 2>&1 || { echo "❌ Node.js topilmadi (>=20 kerak)"; exit 1; }
[ -d node_modules ] || { echo "📦 Paketlar o'rnatilmoqda..."; npm install; }
[ -f .env ] || { echo "⚠️  .env yo'q: cp .env.example .env va qiymatlarni to'ldiring"; exit 1; }

npx prisma generate >/dev/null
npx prisma migrate deploy
echo "🚀 Backend ishga tushirilmoqda http://localhost:8765 ..."
npm run start:dev
