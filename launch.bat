@echo off
cd /d "%~dp0"
python --version >nul 2>&1
if not errorlevel 1 (
    python launch.py %*
    if errorlevel 1 pause
    exit /b
)
py -3 --version >nul 2>&1
if not errorlevel 1 (
    py -3 launch.py %*
    if errorlevel 1 pause
    exit /b
)
echo Python 3 is required. Install Python, then reopen this file.
pause
exit /b 1
