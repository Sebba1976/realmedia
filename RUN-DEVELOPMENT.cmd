@echo off
setlocal

rem Run from this project's folder and check that Node.js is installed.

cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
 echo Node.js is required. Install the LTS version from https://nodejs.org/
 goto failed
)

rem Install dependencies on first use, using the lockfile when available.

if not exist node_modules (
 if exist package-lock.json (
  call npm ci
 ) else (
  call npm install
 )
 if errorlevel 1 goto failed
)

rem Start Electron as a desktop app, including from terminals used by developer tools.

call npm run setup:player
if errorlevel 1 goto failed

set ELECTRON_RUN_AS_NODE=
call npm start
if errorlevel 1 goto failed
pause
exit /b 0

:failed
echo.
echo Development launch failed. Review the errors above.
pause
exit /b 1
