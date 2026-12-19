@echo off
REM Backend ishga tushirish (Windows)
cd /d "%~dp0backend"

if not exist .venv (
    echo Virtualenv yaratilmoqda...
    python -m venv .venv
)

call .venv\Scripts\activate

python -c "import fastapi" 2>nul
if errorlevel 1 (
    echo Paketlar o'rnatilmoqda...
    pip install -r requirements.txt
)

echo Backend ishga tushirilmoqda http://localhost:8765 ...
uvicorn app.main:app --host 127.0.0.1 --port 8765
pause
