@echo off
chcp 65001 >nul
echo ============================================================
echo   ANTIGRAVITY x IRON MAN 3D 开机动画 - 卸载还原
echo ============================================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1"
echo.
pause
