@echo off
cd /d "%~dp0"
if not exist build mkdir build
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
"%CSC%" /nologo /out:build\icon.exe icon.cs || exit /b 1
build\icon.exe || exit /b 1
"%CSC%" /nologo /target:winexe /win32icon:Aeris.ico /out:Aeris.exe launcher.cs
