@echo off
echo Starting PulseGrid Tunnel...
echo Fixed URL: https://pulse-grid-ssson.serveo.net
echo.
ssh -o StrictHostKeyChecking=no -i id_rsa -R pulse-grid-ssson:80:localhost:8000 serveo.net
pause
