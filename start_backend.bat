@echo off
REM Backend ishga tushirish (Windows)
REM Loyiha backendi: backend\ (NestJS + Prisma + PostgreSQL).
cd /d "%~dp0backend"

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js topilmadi ^(20+ kerak^): https://nodejs.org
    pause
    exit /b 1
)

if not exist node_modules (
    echo Paketlar o'rnatilmoqda...
    call npm install
)

if not exist .env (
    echo .env topilmadi: copy .env.example .env va qiymatlarni to'ldiring
    pause
    exit /b 1
)

call npx prisma generate
call npx prisma migrate deploy
echo Backend ishga tushirilmoqda http://localhost:8765 ...
call npm run start:dev
pause
