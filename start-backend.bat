@echo off
cd /d "%~dp0backend"
echo Stopping any old backend on port 8000...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)
echo Starting SimpleASO backend on http://localhost:8000
python run.py
