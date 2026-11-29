$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backendRoot = Join-Path $projectRoot "backend"
$venvPython = Join-Path $backendRoot ".venv\Scripts\python.exe"
$envFile = Join-Path $backendRoot ".env"

if (-not (Test-Path -LiteralPath $venvPython)) {
    throw "Backend virtual environment is missing. Run: py -3.13 -m venv backend\.venv"
}

$databaseLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
if (-not $databaseLine) {
    throw "DATABASE_URL is missing from backend/.env"
}

$databaseUrl = $databaseLine.Substring($databaseLine.IndexOf('=') + 1).Trim().Trim('"')
$databaseUrl = $databaseUrl -replace '^postgresql\+psycopg://', 'postgresql+psycopg2://'
$databaseUrl = $databaseUrl -replace '^postgresql://', 'postgresql+psycopg2://'
$env:DATABASE_URL = $databaseUrl -replace '@db(?::5432)?/', '@localhost:5434/'
$env:COOKIE_SECURE = "false"
$env:COOKIE_SAMESITE = "lax"
$env:HSTS_ENABLED = "false"
$env:CORS_ALLOW_ORIGINS = "http://localhost:3002,http://127.0.0.1:3002"

Set-Location $backendRoot
& $venvPython -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
