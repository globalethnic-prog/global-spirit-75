@echo off
title Global Spirit 75 - Retro Online Radio
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed yet.
  echo Please download and install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies for Global Spirit 75...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting Global Spirit 75 on http://localhost:3000 ...
start "" "http://localhost:3000"
call npm run dev
pause
