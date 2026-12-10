param(
    [switch]$SoloVerificar
)

$ErrorActionPreference = "Stop"

function Refresh-Path {
    $machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = "$machinePath;$userPath"
}

function Ensure-Winget {
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
        Write-Host "[ERROR] winget no esta disponible en este equipo. Instale App Installer desde Microsoft Store." -ForegroundColor Red
        exit 1
    }
}

Write-Host "=== Verificacion de Requisitos del Sistema ===" -ForegroundColor Cyan

# 1. Verificar .NET 10 SDK
$dotnetOk = $false
if (Get-Command dotnet -ErrorAction SilentlyContinue) {
    $sdks = & dotnet --list-sdks 2>$null
    if ($sdks -match "^10\.0\.") {
        $dotnetOk = $true
        Write-Host "[OK] .NET SDK 10.0 detectado." -ForegroundColor Green
    } else {
        Write-Host "[!] Se detecto .NET SDK pero no la version 10.0 requerida." -ForegroundColor Yellow
    }
} else {
    Write-Host "[!] .NET SDK no esta instalado." -ForegroundColor Yellow
}

if (-not $dotnetOk) {
    if ($SoloVerificar) { exit 2 }
    Ensure-Winget
    Write-Host "[+] Instalando/actualizando .NET 10 SDK via winget..." -ForegroundColor Cyan
    winget install --id Microsoft.DotNet.SDK.10 --exact --accept-source-agreements --accept-package-agreements --silent
    Refresh-Path
    $sdks = & dotnet --list-sdks 2>$null
    if (-not ($sdks -match "^10\.0\.")) {
        Write-Host "[ERROR] No se pudo verificar .NET 10 SDK tras la instalacion. Reinicie la terminal e intente nuevamente." -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK] .NET 10 SDK instalado correctamente." -ForegroundColor Green
}

# 2. Verificar Python compatible con TensorFlow (3.10, 3.11 o 3.12 de 64 bits)
$pythonCmd = $null
foreach ($ver in @("3.10", "3.11", "3.12")) {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        $testOut = & py -$ver -c "import struct; print(struct.calcsize('P')*8)" 2>$null
        if ($LASTEXITCODE -eq 0 -and $testOut -eq "64") {
            $pythonCmd = "py -$ver"
            Write-Host "[OK] Python $ver (64-bit) compatible detectado." -ForegroundColor Green
            break
        }
    }
}

if (-not $pythonCmd -and (Get-Command python -ErrorAction SilentlyContinue)) {
    $pyVer = & python -c "import sys, struct; print(f'{sys.version_info.major}.{sys.version_info.minor}:{struct.calcsize(\"P\")*8}')" 2>$null
    if ($pyVer -match "^3\.(10|11|12):64$") {
        $pythonCmd = "python"
        Write-Host "[OK] Python ($pyVer) compatible detectado." -ForegroundColor Green
    } else {
        Write-Host "[!] Version de Python actual ($pyVer) no es compatible con TensorFlow (requiere 3.10 - 3.12 de 64 bits)." -ForegroundColor Yellow
    }
}

if (-not $pythonCmd) {
    if ($SoloVerificar) { exit 3 }
    Ensure-Winget
    Write-Host "[+] Instalando/actualizando Python 3.11 (64-bit) via winget..." -ForegroundColor Cyan
    winget install --id Python.Python.3.11 --exact --accept-source-agreements --accept-package-agreements --silent
    Refresh-Path
    $testOut = & py -3.11 -c "import sys; print(sys.version)" 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] No se pudo detectar Python 3.11 tras la instalacion. Reinicie la terminal." -ForegroundColor Red
        exit 1
    }
    $pythonCmd = "py -3.11"
    Write-Host "[OK] Python 3.11 instalado correctamente." -ForegroundColor Green
}

# 3. Verificar Docker Desktop
$dockerOk = [bool](Get-Command docker -ErrorAction SilentlyContinue)
if ($dockerOk) {
    Write-Host "[OK] Docker CLI detectado." -ForegroundColor Green
} else {
    Write-Host "[!] Docker Desktop no esta instalado." -ForegroundColor Yellow
    if (-not $SoloVerificar) {
        Ensure-Winget
        Write-Host "[+] Instalando Docker Desktop via winget..." -ForegroundColor Cyan
        winget install --id Docker.DockerDesktop --exact --accept-source-agreements --accept-package-agreements --silent
        Refresh-Path
    }
}

Write-Output "PYTHON_CMD=$pythonCmd"
