@echo off
cd /d "%~dp0"
echo Starting EyeBlink Morse ML Service on ws://0.0.0.0:8765...
if exist venv\Scripts\activate.bat (
    call venv\Scripts\activate.bat
)
python main.py
pause

