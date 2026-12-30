@echo off
cd /d "%~dp0"
if not exist ..\..\shared\engine-shell.js (
 echo Missing Pack-00. Extract works\B-03 to the root of your Pack-00 project.
 pause
 exit /b 1
)
node start.mjs
if errorlevel 1 pause
