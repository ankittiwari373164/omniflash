@echo off
:: ============================================================
:: run-pc.bat — starts Flow Studio on your PC (generation ON)
:: A real Chrome window opens when generating. Keep this running.
:: ============================================================
cd /d "%~dp0"
echo Starting Flow Studio (generation enabled)...
echo Dashboard: http://localhost:3000
echo.
node server.js
pause
