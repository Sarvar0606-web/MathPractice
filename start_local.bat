@echo off
chcp 65001 >nul
title MathBot (kompyuterda)
cd /d "%~dp0"

if not exist ".env" (
    echo [XATO] .env fayli topilmadi. BOT_TOKEN va WEBHOOK_SECRET yozilgan .env kerak.
    pause
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo Virtual muhit yaratilmoqda...
    python -m venv .venv || (echo [XATO] Python o'rnatilmagan: https://www.python.org/downloads/ & pause & exit /b 1)
)

echo Kutubxonalar tekshirilmoqda...
".venv\Scripts\python.exe" -m pip install -q --disable-pip-version-check flask requests python-dotenv openpyxl fpdf2 Pillow

".venv\Scripts\python.exe" run_local.py
pause
