@echo off
REM Frontend ishga tushirish (Windows)
cd /d "%~dp0frontend"

if not exist node_modules (
    echo npm install...
    call npm install
)

echo Frontend ishga tushirilmoqda http://localhost:3000 ...
echo Deklaratsiya: http://localhost:3000/declarations/new
set NEXT_PUBLIC_API_BASE=http://localhost:8765
call npm run dev
pause
