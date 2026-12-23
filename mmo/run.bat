@echo off
cd /d "%~dp0"
py -3 -m venv .venv || exit /b 1
.venv\Scripts\python.exe -m pip install -r requirements.txt || exit /b 1
echo Open http://127.0.0.1:8766/
.venv\Scripts\python.exe server.py %*
pause
