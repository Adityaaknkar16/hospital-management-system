@echo off
cd /d "%~dp0server"
echo ========================================================
echo   ICTHospital MERN Backend Server
echo ========================================================
if not exist node_modules (
    echo [1/3] Installing backend dependencies...
    call npm install
) else (
    echo [1/3] Backend dependencies already installed.
)
echo [2/3] Checking MongoDB connection and seeding initial data...
call npm run seed
echo [3/3] Starting backend server on http://localhost:5000...
call npm run dev
pause

