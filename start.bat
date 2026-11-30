@echo off
title BUSGP - Rutas de La Laguna
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL%==0 (
  set NODE_BIN=node
) else (
  set NODE_BIN=C:\laragon\bin\nodejs\node-v22\node.exe
)

echo Iniciando servidor BUSGP en http://localhost:3000 ...
"%NODE_BIN%" --no-warnings server.js
pause
