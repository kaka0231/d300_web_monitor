@echo off
title LDROBOT D300 Radar Monitor (Windows)
cd /d "%~dp0"
echo Starting LDROBOT D300 Web Monitor on http://localhost:8080 ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080
pause
