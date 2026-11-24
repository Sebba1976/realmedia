@echo off
setlocal

rem Run from this project's folder even when double-clicked elsewhere.

cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
 echo Node.js is required. Install the LTS version from https://nodejs.org/
 goto failed
)

rem Install the locked dependencies, then check the app before packaging.

if exist package-lock.json (
 call npm ci
) else (
 call npm install
)
if errorlevel 1 goto failed
rem Ensure the pinned native player is available before packaging.

call npm run setup:player
if errorlevel 1 goto failed
call npm run check
if errorlevel 1 goto failed
call npm run build:windows
if errorlevel 1 goto failed

rem Open the installer and portable EXE output folder after a successful build.

echo.
echo Finished. Open the dist folder for the installer and portable EXE.
start "" "%~dp0dist"
pause
exit /b 0

:failed
echo.
echo Build failed. Review the errors above.
pause
exit /b 1
