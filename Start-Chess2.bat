@echo off
title Chess 2 PWA Server
cd /d "%~dp0"

echo Starte Chess 2 PWA Server auf http://localhost:8080/ ...
start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:8080/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8080
pause
