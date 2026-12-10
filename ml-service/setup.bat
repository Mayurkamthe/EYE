@echo off
echo ========================================================
echo EyeBlink Morse - Python ML Service Setup
echo ========================================================

cd /d "%~dp0"

echo Creating Python virtual environment...
python -m venv venv
if errorlevel 1 (
    echo Python not found. Please install Python 3.10+ and add it to PATH.
    pause
    exit /b 1
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo Installing dependencies from requirements.txt...
pip install --upgrade pip
pip install -r requirements.txt

echo Training initial Random Forest Blink Classifier...
python train\train_classifier.py

echo.
echo ========================================================
echo Setup Complete!
echo Run start.bat or:
echo   call venv\Scripts\activate.bat
echo   python main.py
echo ========================================================
pause

