@echo off
cd /d "%~dp0mail-template"
if "%PORT%"=="" set PORT=8091
node server.js
pause
