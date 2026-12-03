@echo off
title MELOGLOSIA - no cierres esta ventana mientras uses la pagina
cd /d "%~dp0"
echo.
echo   MELOGLOSIA:  http://localhost:8766/
echo   Deja esta ventana abierta. Para terminar, cierrala.
echo.
start "" "http://localhost:8766/"
"C:\Program Files\Fontlab\FontLab 8\python.exe" -I -m http.server 8766 --bind 127.0.0.1
pause
