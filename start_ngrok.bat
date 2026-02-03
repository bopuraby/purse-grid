@echo off
echo Starting Ngrok Tunnel (Fixed Domain)...
echo URL: https://kamdyn-furibund-lesa.ngrok-free.dev
echo.
.\ngrok.exe http --domain=kamdyn-furibund-lesa.ngrok-free.dev 8000
pause
