@echo off
title Global Spirit 75 - Online via Cloudflare Tunnel
cd /d "%~dp0"

start "Global Spirit 75 Server" cmd /k "npm run dev"
timeout /t 3 /nobreak >nul
echo Starting Cloudflare Tunnel...
cloudflared tunnel --url http://localhost:3000
pause
