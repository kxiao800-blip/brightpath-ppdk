@echo off
setlocal
cd /d "%~dp0"
if not exist ".env" (
  echo Set up the local Oracle connection first. See README.md.
  pause
  exit /b 1
)
if not exist "node_modules\next\dist\bin\next" (
  call npm ci || goto failed
)
if not exist ".next\BUILD_ID" (
  call npm run build || goto failed
)
echo Open http://127.0.0.1:3000 in your browser. Keep this window open.
call npm start
if errorlevel 1 goto failed
exit /b 0

:failed
echo Check the error above. If port 3000 is in use, check whether BrightPath is already running.
pause
exit /b 1
