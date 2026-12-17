@echo off
cd /d "%~dp0"
echo Starting EyeBlink Morse ML Service on port 8765. For a phone on Wi-Fi set ML_HOST=0.0.0.0 and ML_TOKEN first.
if exist venv\Scripts\activate.bat (
    call venv\Scripts\activate.bat
)
python main.py
pause

