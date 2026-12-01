@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Chua cai Node.js. Tai tai https://nodejs.org ^(ban LTS^) roi chay lai file nay. & pause & exit /b)
node build-regions.js
echo.
echo Xong. Mo trang Weapon / Sets roi bam Ctrl + F5.
pause
