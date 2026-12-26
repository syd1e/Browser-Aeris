@echo off
cd /d "%~dp0"
if not exist build\runtime\firefox.exe (
  python build.py || (pause & exit /b 1)
)
start "" "build\runtime\firefox.exe" -no-remote -profile "%CD%\profile" -purgecaches
