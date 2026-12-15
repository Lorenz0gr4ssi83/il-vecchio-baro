@echo off
title Il Vecchio Baro - casino tra amici
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Manca Node.js su questo PC: installalo da Software Center o chiedi all'ufficio IT.
  echo.
  pause
  exit /b 1
)
rem apre il browser dopo 2 secondi, quando il casino e' pronto (BARO_SENZA_BROWSER serve solo alle prove automatiche)
if not defined BARO_SENZA_BROWSER start "" /b cmd /c "timeout /t 2 /nobreak >nul & start "" http://localhost:8777"
node server.js
echo.
echo  Il casino si e' chiuso.
if not defined BARO_SENZA_BROWSER pause
