@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080
  node server.js 8080
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080
  python -m http.server 8080 --bind 0.0.0.0
  goto :eof
)
echo Instale o Node.js (https://nodejs.org) ou o Python para rodar o servidor.
echo Enquanto isso, voce pode abrir o index.html direto no navegador.
pause
