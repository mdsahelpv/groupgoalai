#!/usr/bin/env pwsh
# ─── GroupGoalAI — One-command Dev Environment ──────────────
# Usage: .\dev.ps1 [-NoMl] [-NoWeb]
# Starts all dependencies (Postgres, Redis) and services.
# ────────────────────────────────────────────────────────────

param(
  [switch]$NoMl,
  [switch]$NoWeb
)

$ErrorActionPreference = "Stop"
$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "╔════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  GroupGoalAI — Dev Environment                ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════╝" -ForegroundColor Cyan

# 1. Start dependencies
Write-Host "`n[1/3] Starting Postgres & Redis..." -ForegroundColor Yellow
docker compose -f "$rootDir\docker-compose.yml" up -d postgres redis
if (-not $?) { throw "Failed to start dependencies" }

# Wait for Postgres
Write-Host "      Waiting for Postgres to be ready..." -ForegroundColor Gray
docker compose -f "$rootDir\docker-compose.yml" exec -T postgres pg_isready -U postgres
while (-not $?) {
  Start-Sleep -Seconds 1
  docker compose -f "$rootDir\docker-compose.yml" exec -T postgres pg_isready -U postgres
}
Write-Host "      Postgres is ready ✓" -ForegroundColor Green

# 2. Install deps if needed
if (-not (Test-Path "$rootDir\backend\node_modules")) {
  Write-Host "`n[2/3] Installing backend dependencies..." -ForegroundColor Yellow
  & "npm" "install" "--prefix" "$rootDir\backend"
}

if (-not (Test-Path "$rootDir\web\node_modules") -and -not $NoWeb) {
  Write-Host "      Installing web dependencies..." -ForegroundColor Yellow
  & "npm" "install" "--prefix" "$rootDir\web"
}

# 3. Run migrations
Write-Host "`n[3/3] Running database migrations..." -ForegroundColor Yellow
& "npx" "--prefix" "$rootDir\backend" "prisma" "migrate" "dev"
if (-not $?) {
  Write-Host "      Migration failed — trying deploy..." -ForegroundColor Gray
  & "npx" "--prefix" "$rootDir\backend" "prisma" "migrate" "deploy"
}

# 4. Start services
Write-Host "`nStarting services...`n" -ForegroundColor Cyan

$jobs = @()

# Backend API
$jobs += Start-Job -ScriptBlock {
  param($dir) Set-Location $dir; npm run dev
} -ArgumentList "$rootDir\backend"

# Web frontend
if (-not $NoWeb) {
  $jobs += Start-Job -ScriptBlock {
    param($dir) Set-Location $dir; npm run dev
  } -ArgumentList "$rootDir\web"
}

Write-Host "  API:   http://localhost:3001" -ForegroundColor Green
Write-Host "  Web:   http://localhost:3000" -ForegroundColor Green
Write-Host "  DB:    postgresql://postgres:postgres@localhost:5432/groupgoalai" -ForegroundColor Green
Write-Host "  Redis: redis://localhost:6379" -ForegroundColor Green
Write-Host "`nPress Ctrl+C to stop all services`n" -ForegroundColor Gray

try {
  $jobs | Wait-Job
} finally {
  $jobs | Stop-Job -PassThru | Remove-Job
  Write-Host "`nAll services stopped." -ForegroundColor Yellow
}
