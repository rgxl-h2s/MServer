@echo off
setlocal
cd /d "%~dp0"
echo MServer Studio setup check
where java >nul 2>nul
if errorlevel 1 (
  echo Java was not found. Install a supported Java runtime from its official provider,
  echo then reopen this window. This script will not install software for you.
  exit /b 1
)
if not exist "server.jar" (
  echo server.jar is missing. Obtain it from your chosen software's official source.
  exit /b 1
)
echo Checks passed. Review README.txt and the server EULA before starting.
exit /b 0
