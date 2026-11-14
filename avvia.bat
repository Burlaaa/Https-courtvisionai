@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js non trovato. Installa la versione LTS da https://nodejs.org (serve Node 20 o superiore^).
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installo le dipendenze...
  call npm ci || (echo Installazione fallita. & pause & exit /b 1)
)

if not exist .next (
  echo Compilo il sito, la prima volta richiede un paio di minuti...
  call npm run build || (echo Build fallita. & pause & exit /b 1)
)

start "" http://localhost:3000
echo CourtVision AI su http://localhost:3000 - chiudi questa finestra per fermarlo.
call npm start
pause
