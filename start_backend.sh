#!/bin/bash
# Backend ishga tushirish skripti (Linux/Mac)
# MUHIM: Python 3.12 talab qilinadi (3.13/3.14 da pydantic-core build xatosi bo'ladi).
set -e

cd "$(dirname "$0")/backend"

# Python 3.12 ni topish (mac brew, yoki tizimdagi python3.12)
PY=""
for c in python3.12 /opt/homebrew/opt/python@3.12/bin/python3.12 /usr/local/opt/python@3.12/bin/python3.12; do
    if command -v "$c" >/dev/null 2>&1; then PY="$c"; break; fi
done
if [ -z "$PY" ]; then
    echo "❌ Python 3.12 topilmadi. O'rnating:"
    echo "   Mac:    brew install python@3.12"
    echo "   Ubuntu: sudo apt install python3.12 python3.12-venv"
    exit 1
fi
echo "🐍 Python: $($PY --version)"

if [ ! -d ".venv" ]; then
    echo "🔧 Virtualenv yaratilmoqda ($PY)..."
    "$PY" -m venv .venv
fi

source .venv/bin/activate

if ! python -c "import fastapi" 2>/dev/null; then
    echo "📦 Paketlar o'rnatilmoqda..."
    pip install --upgrade pip
    pip install -r requirements.txt
fi

if [ ! -f ".env" ]; then
    echo "⚠️  .env topilmadi — .env.example dan nusxa oling va GEMINI_API_KEY ni qo'ying:"
    echo "    cp .env.example .env"
    exit 1
fi

echo "🚀 Backend ishga tushirilmoqda http://localhost:8765 ..."
uvicorn app.main:app --host 127.0.0.1 --port 8765
