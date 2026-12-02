@echo off
setlocal

rem Use this project folder and let GitHub CLI handle browser sign-in; no password belongs here.

cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 24 LTS, then run this script again.
 pause
 exit /b 1
)
node "%~dp0scripts\setup-github.cjs" %*
set "setup_result=%errorlevel%"
echo.
pause
exit /b %setup_result%
