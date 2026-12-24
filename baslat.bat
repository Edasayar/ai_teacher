@echo off
title AI Ogretmen
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup tekrar deneyin. & pause & exit /b 1)
if not exist .env.local (
  copy .env.local.example .env.local >nul
  echo .env.local olusturuldu. ANTHROPIC_API_KEY satirini doldurup bu dosyayi tekrar calistirin. (Demo odeme acik: PAYMENT_DEMO=1)
  notepad .env.local
  pause
  exit /b 0
)
if not exist node_modules (
  echo Paketler kuruluyor, ilk seferde birkac dakika surebilir...
  call npm install || (echo Kurulum basarisiz. & pause & exit /b 1)
)
echo Uygulama derleniyor...
call npm run build || (echo Derleme basarisiz. & pause & exit /b 1)
echo.
echo Uygulama baslatiliyor: http://localhost:3000
echo Kapatmak icin bu pencereyi kapatin.
start "" cmd /c "timeout /t 4 >nul & start http://localhost:3000"
call npm start
pause
