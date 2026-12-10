@echo off
setlocal enabledelayedexpansion
title Instalador Automatico - Sistema de Somnolencia
cd /d "%~dp0"

echo =======================================================
echo   VERIFICACION E INSTALACION EN NUEVA PC
echo =======================================================
echo.

echo [1/5] Verificando e instalando versiones requeridas (.NET 10, Python 3.10-3.12, Docker)...
set "PYTHON_CMD="
for /f "tokens=1,* delims==" %%A in ('powershell -ExecutionPolicy Bypass -File "%~dp0verificar-entorno.ps1"') do (
    if "%%A"=="PYTHON_CMD" set "PYTHON_CMD=%%B"
)

if not defined PYTHON_CMD (
    echo [ERROR] No se pudo determinar un interprete de Python compatible.
    pause
    exit /b 1
)

echo [OK] Interprete seleccionado: %PYTHON_CMD%
echo.

echo [2/5] Configurando entorno virtual de Python sin cache innecesaria...
cd ai-ocular-service
if exist venv rmdir /s /q venv
%PYTHON_CMD% -m venv venv
call .\venv\Scripts\activate.bat
python -m pip install --no-cache-dir --upgrade pip
pip install --no-cache-dir tensorflow tf-keras pillow "numpy<2.0" grpcio grpcio-tools h5py
python -m grpc_tools.protoc -I../protos --python_out=. --grpc_python_out=. ../protos/ocular_detector.proto
cd ..

echo.
echo [3/5] Restaurando y compilando solucion .NET 10 (Arquitectura Hexagonal)...
dotnet restore Somnolencia.slnx
dotnet build Somnolencia.slnx --no-restore

echo.
echo [4/5] Verificando herramienta Entity Framework Core...
dotnet tool list --global | findstr /i "dotnet-ef" >nul 2>&1
if !ERRORLEVEL! NEQ 0 (
    dotnet tool install --global dotnet-ef
) else (
    dotnet tool update --global dotnet-ef
)

echo.
echo [5/5] Descargando imagen de Redis en Docker (si Docker esta activo)...
docker info >nul 2>&1
if !ERRORLEVEL! EQU 0 (
    docker compose pull
) else (
    echo [AVISO] Docker no esta ejecutandose ahora; iniciar-sistema.bat lo iniciara automaticamente.
)

echo.
echo [OK] Instalacion y actualizacion completadas. Ya puedes ejecutar iniciar-sistema.bat
pause
