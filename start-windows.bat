@echo off
cd /d "%~dp0"
if not exist node_modules call npm install || goto :err
call npm run build || goto :err
start "" cmd /c "timeout /t 3 >nul & start http://localhost:3000"
call npm start
:err
pause
