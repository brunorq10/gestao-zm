# PostgreSQL portátil de desenvolvimento (sem serviço do Windows, sem admin).
# Instalado em %LOCALAPPDATA%\pgsql-portatil; escuta só em localhost:5432.
# Uso: pnpm db:iniciar | pnpm db:parar | pnpm db:estado
param([ValidateSet("iniciar", "parar", "estado")][string]$acao = "estado")

$base = Join-Path $env:LOCALAPPDATA "pgsql-portatil"
$pgCtl = Join-Path $base "pgsql\bin\pg_ctl.exe"
$dados = Join-Path $base "data"
$log = Join-Path $base "postgres.log"

if (-not (Test-Path $pgCtl)) {
  Write-Error "PostgreSQL portátil não encontrado em $base."
  exit 1
}

switch ($acao) {
  "iniciar" {
    # Start-Process solta o console: o pg_ctl direto prende o terminal.
    # Sem -Wait: no Windows PowerShell ele espera também o servidor (processo filho).
    Start-Process -FilePath $pgCtl -ArgumentList "-D", "`"$dados`"", "-l", "`"$log`"", "start" -WindowStyle Hidden
    $pronto = Join-Path $base "pgsql\bin\pg_isready.exe"
    foreach ($tentativa in 1..30) {
      & $pronto -h localhost -q
      if ($LASTEXITCODE -eq 0) { "PostgreSQL pronto em localhost:5432."; exit 0 }
      Start-Sleep -Milliseconds 500
    }
    Write-Error "PostgreSQL não respondeu em 15s. Veja $log"
    exit 1
  }
  "parar" { & $pgCtl -D $dados -m fast stop }
  "estado" { & $pgCtl -D $dados status | Select-Object -First 1 }
}
