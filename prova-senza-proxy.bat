@echo off
cd /d "%~dp0"

set CHROME=
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe

if "%CHROME%"=="" (
  echo Chrome non trovato in Program Files. Apri Chrome a mano e vai su:
  echo     http://127.0.0.1:3000
  pause
  exit /b 1
)

echo Apro Chrome SENZA proxy su http://127.0.0.1:3000
start "" "%CHROME%" --no-proxy-server --user-data-dir="%TEMP%\courtvision-chrome" http://127.0.0.1:3000
echo Se qui il sito si vede, la causa era il proxy di sistema di Windows.
pause
