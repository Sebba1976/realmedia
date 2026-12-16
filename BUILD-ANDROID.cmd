@echo off
setlocal
cd /d "%~dp0"
node scripts/build-android.cjs
if errorlevel 1 goto failed
echo Android APK and checksum are in dist.
pause
exit /b 0
:failed
echo Android build stopped. Review the error above.
pause
exit /b 1
