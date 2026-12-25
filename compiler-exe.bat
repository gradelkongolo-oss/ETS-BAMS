@echo off
chcp 65001 >nul
title Compilation Windows - ETS BAMS SERVICES.EXE

echo ========================================================
echo   COMPILATION WINDOWS - ETS BAMS SERVICES.EXE
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERREUR] Node.js n'est pas installe sur ce PC.
  echo Telechargez et installez Node.js 20 LTS depuis https://nodejs.org
  echo puis relancez ce script.
  echo.
  pause
  exit /b 1
)

echo [1/3] Version de Node.js detectee :
node -v
echo.

echo [2/3] Installation des dependances (npm install)...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo [ERREUR] L'installation des dependances a echoue.
  echo Verifiez votre connexion Internet puis relancez ce script.
  pause
  exit /b 1
)
echo.

echo [3/3] Compilation de l'executable Windows (x64)...
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npm run electron:build
if errorlevel 1 (
  echo.
  echo [ERREUR] La compilation a echoue. Consultez le message ci-dessus.
  pause
  exit /b 1
)

echo.
echo ========================================================
echo   COMPILATION TERMINEE !
echo   Les fichiers sont disponibles dans le dossier : release\
echo     - release\ETS BAMS SERVICES.exe        (portable)
echo     - release\ETS BAMS SERVICES Setup.exe  (installateur)
echo ========================================================
echo.

if exist release (
  explorer release
)

pause
