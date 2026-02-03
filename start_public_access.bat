@echo off
echo Starting Cloudflare Tunnel...
echo This will generate a public URL for your local server (http://localhost:8000).
echo Look for the URL ending in .trycloudflare.com below.
echo.
cloudflared.exe tunnel --url http://localhost:8000
pause
