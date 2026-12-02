@echo off
setlocal
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo Python nao foi encontrado. Instale Python 3.10+ e tente novamente.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js e npm nao foram encontrados. Instale Node.js 20+ e tente novamente.
  pause
  exit /b 1
)

echo Instalando dependencias do backend...
python -m pip install -r "backend\requirements.txt"
if errorlevel 1 (
  echo Falha ao instalar dependencias Python.
  pause
  exit /b 1
)

echo Instalando dependencias do frontend...
pushd "frontend"
if not exist "node_modules" npm install
if errorlevel 1 (
  popd
  echo Falha ao instalar dependencias JavaScript.
  pause
  exit /b 1
)

start "Vale Localiza API" cmd /k "cd /d ""%~dp0backend"" && python app.py"
npm run dev
popd
