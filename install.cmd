@echo off
rem Vibe Learning: double-click to install or update on Windows.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
if errorlevel 1 pause
exit /b %errorlevel%
