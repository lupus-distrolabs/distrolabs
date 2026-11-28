@echo off
title Distrolabs - Public Server & HTTPS Tunnel
cd /d "%~dp0"
echo ================================================
echo   Menjalankan Distrolabs (TikTok Live x Roblox)
echo ================================================
start "Distrolabs Server" cmd /k "node src/server.js"
timeout /t 2 /nobreak > nul
echo Membuka URL Publik HTTPS (Cloudflare Tunnel)...
npx.cmd --yes cloudflared tunnel --url http://localhost:3000
pause
