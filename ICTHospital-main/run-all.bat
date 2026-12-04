@echo off
echo ========================================================
echo   Launching ICTHospital Management System (MERN Stack)
echo ========================================================
start "ICTHospital Backend (Port 5000)" "%~dp0run-server.bat"
timeout /t 3 /nobreak >nul
start "ICTHospital Frontend (Port 5173)" "%~dp0run-client.bat"
echo.
echo Both Server and Client windows have been launched!
echo Backend:  http://localhost:5000
echo Frontend: http://localhost:5173
echo.

