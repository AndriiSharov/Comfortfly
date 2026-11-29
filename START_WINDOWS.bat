@echo off
setlocal enabledelayedexpansion
title Frankfurt Airport (FRA) - Desktop App Launcher
cd /d "%~dp0"

echo ========================================================
echo   Frankfurt Airport (FRA) Interactive Desktop Portal
echo ========================================================
echo.

set "NODE_EXE=node"

REM "where node" is unreliable (PATH not refreshed yet, App Execution Aliases,
REM antivirus, nvm-windows shims, etc). Actually try to run it first.
node --version >nul 2>nul
if not errorlevel 1 goto :node_found

REM Not on PATH for this session - check the usual install locations directly.
if exist "%ProgramFiles%\nodejs\node.exe" (
  set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
  goto :node_found
)
if exist "%ProgramFiles(x86)%\nodejs\node.exe" (
  set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
  goto :node_found
)
if exist "%LocalAppData%\Programs\nodejs\node.exe" (
  set "NODE_EXE=%LocalAppData%\Programs\nodejs\node.exe"
  goto :node_found
)
if exist "%APPDATA%\nvm\current\node.exe" (
  set "NODE_EXE=%APPDATA%\nvm\current\node.exe"
  goto :node_found
)

echo [Node.js not found] Trying to install it automatically via winget...
where winget >nul 2>nul
if errorlevel 1 goto :node_missing

winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
if errorlevel 1 goto :node_missing

echo.
echo Node.js was just installed. Please CLOSE this window and double-click
echo START_WINDOWS.bat again so this terminal picks up the new PATH.
pause
exit /b 0

:node_missing
echo.
echo [ERROR] Node.js 22.5+ is required and could not be installed automatically.
echo Download it from https://nodejs.org/ (choose the LTS version), install it,
echo then close this window and run START_WINDOWS.bat again.
pause
exit /b 1

:node_found
echo Using Node.js at: "%NODE_EXE%"
"%NODE_EXE%" --version

"%NODE_EXE%" -p "process.versions.node" > "%TEMP%\_fra_node_ver.txt"
set /p NODE_VER=<"%TEMP%\_fra_node_ver.txt"
del "%TEMP%\_fra_node_ver.txt" >nul 2>nul
for /f "tokens=1,2 delims=." %%a in ("%NODE_VER%") do (
  set "NODE_MAJOR=%%a"
  set "NODE_MINOR=%%b"
)
set /a NODE_OK=0
if !NODE_MAJOR! GTR 22 set /a NODE_OK=1
if !NODE_MAJOR! EQU 22 if !NODE_MINOR! GEQ 5 set /a NODE_OK=1
if !NODE_OK! EQU 0 (
  echo [ERROR] Node.js 22.5+ is required ^(the built-in accounts database needs Node's SQLite support^).
  echo Please upgrade Node.js from https://nodejs.org/ and run this script again.
  pause
  exit /b 1
)

if not exist ".env" (
  if exist ".env.example" copy ".env.example" ".env" >nul
)

for /f "delims=" %%i in ('"%NODE_EXE%" -p "process.execPath"') do set "NODE_PATH=%%i"
for %%i in ("!NODE_PATH!") do set "NPM_CMD=%%~dpinpm.cmd"
if not exist "!NPM_CMD!" (
  echo [ERROR] npm was not found next to Node.js. Please reinstall Node.js from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules\nodemailer" (
  echo Installing runtime dependencies (this can take a minute on first run)...
  call "!NPM_CMD!" install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

if not exist "client\dist\index.html" (
  echo Building frontend...
  call "!NPM_CMD!" run build
  if errorlevel 1 (
    echo [ERROR] Frontend build failed. See the error above.
    pause
    exit /b 1
  )
)

echo Starting local Frankfurt Airport backend server on port 3000...
start "FRA Server" /min cmd /c ""%NODE_EXE%" server\index.js"

timeout /t 2 /nobreak >nul

echo Opening http://127.0.0.1:3000 in your browser ...
start http://127.0.0.1:3000
exit /b 0
