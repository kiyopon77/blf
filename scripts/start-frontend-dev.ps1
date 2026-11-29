$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$frontendRoot = Join-Path $projectRoot "frontend"

Set-Location $frontendRoot
$env:NEXT_PUBLIC_API_URL = "http://localhost:8000"
& npm.cmd run dev -- --hostname 127.0.0.1 --port 3002
