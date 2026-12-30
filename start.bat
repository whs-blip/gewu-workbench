@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo 请安装 Node.js 20 以上版本后再打开。 & pause & exit /b 1)
node serve.mjs --open
if errorlevel 1 pause
