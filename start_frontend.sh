#!/bin/bash
# Frontend ishga tushirish skripti (Linux/Mac)
set -e

cd "$(dirname "$0")/frontend"

if [ ! -d "node_modules" ]; then
    echo "📦 npm install..."
    npm install
fi

echo "🚀 Frontend ishga tushirilmoqda http://localhost:3000 ..."
echo "🎯 Deklaratsiya: http://localhost:3000/declarations/new"
NEXT_PUBLIC_API_BASE=http://localhost:8765 npm run dev
