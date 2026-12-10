@echo off
setlocal enabledelayedexpansion
title Lanzador Sistema de Monitoreo de Somnolencia
cd /d "%~dp0"

echo =======================================================
echo   SISTEMA DE MONITOREO DE SOMNOLENCIA Y FATIGA OCULAR
echo =======================================================
echo.

echo [0/4] Verificando requisitos (.NET 10, Python y entorno virtual)...
powershell -ExecutionPolicy Bypass -File "%~dp0verificar-entorno.ps1" -SoloVerificar >nul 2>&1
if !ERRORLEVEL! NEQ 0 (
    echo [!] Faltan requisitos o versiones correctas en esta PC. Ejecutando instalador automatico...
    call "%~dp0instalar-en-nueva-pc.bat"
)

if not exist "%~dp0ai-ocular-service\venv\Scripts\python.exe" (
    echo [!] Entorno virtual de Python no encontrado. Configurando automaticamente...
    call "%~dp0instalar-en-nueva-pc.bat"
) else (
    "%~dp0ai-ocular-service\venv\Scripts\python.exe" -c "import tensorflow, tf_keras, grpc" >nul 2>&1
    if !ERRORLEVEL! NEQ 0 (
        echo [!] El entorno virtual de Python pertenece a otra PC o esta incompleto. Reconstruyendo...
        call "%~dp0instalar-en-nueva-pc.bat"
    )
)

echo [1/4] Comprobando estado del servicio Docker...
docker info >nul 2>&1
if !ERRORLEVEL! NEQ 0 (
    echo [!] Docker no esta en ejecucion. Intentando iniciar Docker Desktop...
    set "DOCKER_PATH="
    if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (
        set "DOCKER_PATH=%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
    ) else if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
        set "DOCKER_PATH=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
    ) else if exist "%ProgramFiles(x86)%\Docker\Docker\Docker Desktop.exe" (
        set "DOCKER_PATH=%ProgramFiles(x86)%\Docker\Docker\Docker Desktop.exe"
    )

    if defined DOCKER_PATH (
        echo Iniciando: "!DOCKER_PATH!"
        start "" "!DOCKER_PATH!"
        echo Esperando que el motor de Docker termine de inicializar...
        :esperar_docker
        timeout /t 3 /nobreak > nul
        docker info >nul 2>&1
        if !ERRORLEVEL! NEQ 0 (
            echo   Esperando que el demonio Docker responda...
            goto esperar_docker
        )
        echo [OK] Docker Desktop inicializado exitosamente.
    ) else (
        echo [AVISO] No se encontro el ejecutable de Docker Desktop en las rutas estandar.
        echo Asegurese de abrir Docker manualmente si los contenedores fallan.
    )
) else (
    echo [OK] Docker ya se encuentra activo.
)

echo.
echo [2/4] Iniciando contenedor Redis en Docker...
docker compose up -d --remove-orphans

echo.
echo [3/4] Abriendo Terminal 1: Servidor gRPC Python (Inferencia IA Keras)...
start "Terminal 1 - IA Ocular gRPC (Python)" powershell -NoExit -Command "cd '%~dp0ai-ocular-service'; .\venv\Scripts\Activate.ps1; python grpc_ocular_server.py"

echo Abriendo Terminal 2: Servidor Web Hexagonal (.NET 10)...
start "Terminal 2 - Backend Hexagonal (.NET)" powershell -NoExit -Command "cd '%~dp0'; dotnet run --project servidor/src/Somnolencia.WebApi/Somnolencia.WebApi.csproj --urls 'https://0.0.0.0:5001;http://0.0.0.0:5000'"

echo.
echo [4/4] Esperando 6 segundos para levantar la interfaz web...
timeout /t 6 /nobreak > nul
start http://localhost:5000
exit
