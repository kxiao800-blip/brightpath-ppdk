@echo off
setlocal
cd /d "%~dp0"
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22 || (major===22 && minor>=12) ? 0 : 1)"
if errorlevel 1 (
  echo Install Node.js 22.12 or newer and reopen this file.
  goto failed
)
if not exist "node_modules\next\dist\bin\next" (
  call npm ci || goto failed
)
if not exist ".env" (
  echo First run on Oracle Database Free. This creates a new BRIGHTPATH_DEMO user
  echo on localhost:1521/FREEPDB1 and loads fictional classroom data.
  echo SQL*Plus will ask for the SYSTEM password chosen at Oracle installation.
  choice /M "Create the local demo now"
  if errorlevel 2 exit /b 0
  node scripts\setup-local.mjs || goto failed
  call npm run db:setup || goto failed
  call npm run db:seed || goto failed
)
if not exist ".next\BUILD_ID" (
  call npm run build || goto failed
)
echo Open http://127.0.0.1:3000 in your browser. Keep this window open.
call npm start
if errorlevel 1 goto failed
exit /b 0

:failed
echo Check the error above and docs\DEPLOYMENT.md. If port 3000 is in use,
echo check whether BrightPath is already running.
pause
exit /b 1
