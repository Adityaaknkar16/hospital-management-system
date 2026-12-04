@echo off
cd /d "%~dp0client"
echo ========================================================
echo   ICTHospital MERN Frontend Client
echo ========================================================
if not exist node_modules (
    echo [1/2] Installing frontend dependencies...
    call npm install
) else (
    echo [1/2] Frontend dependencies already installed.
)
echo [2/2] Starting Vite React application on http://localhost:5173...
call npm run dev
pause

