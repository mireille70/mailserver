@echo off
cd /d "%~dp0"
set /p BRAND_PASSWORD=Brand setup password (empty = off): 
node server.js
pause
