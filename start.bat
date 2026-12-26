@echo off
chcp 65001 >nul
cd /d "%~dp0"
title بازیخانه — سرور محلی

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 serve.py %*
    goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
    python serve.py %*
    goto :end
)

echo Python 3 روی این سیستم پیدا نشد.
echo از https://www.python.org/downloads/ نصبش کن و دوباره start.bat را اجرا کن.
pause
exit /b 1

:end
if errorlevel 1 pause
