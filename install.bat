@echo off
chcp 65001 >nul
echo ============================================================
echo   ANTIGRAVITY x IRON MAN 3D 开机动画 - 一键安装
echo ============================================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
echo.
pause
