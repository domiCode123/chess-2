@echo off
title Chess 2 Karten-Sandbox Server
cd /d "%~dp0"

netstat -ano | findstr ":8080 " | findstr "LISTENING" >nul 2>&1
if %errorlevel%==0 (
    echo Server laeuft bereits auf Port 8080. Oeffne Karten-Sandbox ...
    start "" "http://localhost:8080/dev/secret-sandbox.html"
    exit /b 0
)

echo Starte Chess 2 Server fuer Karten-Sandbox auf http://localhost:8080/dev/secret-sandbox.html ...
start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:8080/dev/secret-sandbox.html"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1" -Port 8080
pause
