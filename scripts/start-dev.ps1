$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$logRoot = Join-Path $projectRoot ".dev"
New-Item -ItemType Directory -Path $logRoot -Force | Out-Null

docker compose -f (Join-Path $projectRoot "docker-compose.dev.yml") up -d
if ($LASTEXITCODE -ne 0) {
    throw "BLF development database failed to start"
}

Start-Process -FilePath "powershell.exe" -WindowStyle Hidden -WorkingDirectory $projectRoot -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-File", (Join-Path $projectRoot "scripts\start-backend-dev.ps1")
) -RedirectStandardOutput (Join-Path $logRoot "backend.log") -RedirectStandardError (Join-Path $logRoot "backend.error.log")

Start-Process -FilePath "powershell.exe" -WindowStyle Hidden -WorkingDirectory $projectRoot -ArgumentList @(
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-File", (Join-Path $projectRoot "scripts\start-frontend-dev.ps1")
) -RedirectStandardOutput (Join-Path $logRoot "frontend.log") -RedirectStandardError (Join-Path $logRoot "frontend.error.log")

Write-Output "BLF development services are starting:"
Write-Output "Database: 127.0.0.1:5434"
Write-Output "Backend:  http://127.0.0.1:8000"
Write-Output "Frontend: http://localhost:3002"
