@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Chua cai Node.js. Tai tai https://nodejs.org ^(ban LTS^) roi chay lai file nay. & pause & exit /b)
echo [1/3] Tao icon HUD cho trang Skin (ghep _BG + _LINE)...
node build-hud.js
echo.
echo [2/3] Doi _LINE.DTX sang PNG...
node line-png.js
echo.
echo [3/3] Se XOA VINH VIEN moi file *_EFFECT.DTX trong skin\HUD\AMMOICON_* (GIU LAI _BG)
choice /c YN /m "Xoa luon"
if errorlevel 2 (echo Da bo qua buoc xoa. & pause & exit /b)
for /d %%D in ("skin\HUD\AMMOICON_*") do (
  del /q "%%D\*_EFFECT.DTX" 2>nul
)
echo Da xoa xong.
pause
