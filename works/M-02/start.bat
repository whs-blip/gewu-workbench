@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Requires Node.js 22 or newer. & pause & exit /b 1)
start "" /B cmd /c "timeout 2 >nul & start http://127.0.0.1:8110/works/M-02/live.html"
node serve.mjs
pause
