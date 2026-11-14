@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js non trovato. Installa la versione LTS da https://nodejs.org (serve Node 20 o superiore^).
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm non trovato. Dopo aver installato Node.js riavvia il PC e riprova.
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

echo Avvio il server. Il browser si aprira' da solo appena il sito risponde (http://127.0.0.1:3000).
start "" /b node apri-sito.js
echo Lascia aperta questa finestra: chiudendola il sito si ferma.
call npm start
pause
