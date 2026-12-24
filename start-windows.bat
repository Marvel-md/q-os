@echo off
title Q-OS
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Q-OS needs Node.js version 18 or later.
  echo   Install it from https://nodejs.org and run this file again.
  echo.
  pause
  exit /b 1
)
node qos.js
pause
