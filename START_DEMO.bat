@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  start "Factory Intrusion Detection Demo" /min py -m http.server 8000
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    start "Factory Intrusion Detection Demo" /min python -m http.server 8000
  ) else (
    echo Python was not found. Open index.html directly in your browser instead.
    pause
    exit /b 1
  )
)
timeout /t 2 >nul
start "" http://localhost:8000
