@echo off
cd /d "%~dp0"
set OUT=diagnostica.txt

> "%OUT%" echo CourtVision AI - diagnostica
>> "%OUT%" echo Data: %DATE% %TIME%
>> "%OUT%" echo Cartella: %CD%
>> "%OUT%" echo.
>> "%OUT%" echo [Node]
node -v >> "%OUT%" 2>&1
>> "%OUT%" echo [npm]
call npm -v >> "%OUT%" 2>&1
>> "%OUT%" echo.
>> "%OUT%" echo [Porta 3000 in ascolto]
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table -AutoSize" >> "%OUT%" 2>&1
>> "%OUT%" echo [Risposta del sito]
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri http://localhost:3000/ -UseBasicParsing -TimeoutSec 6; 'HTTP ' + $r.StatusCode + ' - ' + $r.RawContentLength + ' byte' } catch { 'ERRORE: ' + $_.Exception.Message }" >> "%OUT%" 2>&1
>> "%OUT%" echo [Contenuto della home]
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri http://localhost:3000/ -UseBasicParsing -TimeoutSec 6; $r.Content.Substring(0, [Math]::Min(300, $r.Content.Length)) } catch { 'n/d' }" >> "%OUT%" 2>&1
>> "%OUT%" echo.
>> "%OUT%" echo [Proxy di Windows - se ProxyEnable vale 1 il browser puo' bloccare localhost]
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable >> "%OUT%" 2>&1
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyServer >> "%OUT%" 2>&1
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyOverride >> "%OUT%" 2>&1
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v AutoConfigURL >> "%OUT%" 2>&1
>> "%OUT%" echo [Proxy WinHTTP]
netsh winhttp show proxy >> "%OUT%" 2>&1
>> "%OUT%" echo.
>> "%OUT%" echo [Policy Chrome gestite dall'organizzazione, se presenti]
reg query "HKLM\SOFTWARE\Policies\Google\Chrome" >> "%OUT%" 2>&1
>> "%OUT%" echo.
>> "%OUT%" echo [Ultime righe di log, se presenti]
if exist .next\*.log type ".next\*.log" >> "%OUT%" 2>&1
>> "%OUT%" echo fine.

echo Diagnostica scritta in %CD%\%OUT%
notepad "%OUT%"
