@echo off
echo Cleaning development caches to free up C drive space...
echo.

echo [1/4] Cleaning npm cache...
call npm cache clean --force 2>nul

echo [2/4] Cleaning pip cache...
cd /d "%~dp0backend"
python -m pip cache purge 2>nul

echo [3/4] Cleaning Cursor sandbox cache...
rmdir /s /q "%TEMP%\cursor-sandbox-cache" 2>nul

echo [4/4] Cleaning Next.js build cache...
cd /d "%~dp0frontend"
rmdir /s /q ".next" 2>nul

echo.
echo Done! C drive space freed.
pause
