# Prepares backend/.env for running AI Kids locally on Windows with Docker Desktop.
#
#   powershell -ExecutionPolicy Bypass -File infra\setup-windows.ps1
#   powershell -ExecutionPolicy Bypass -File infra\setup-windows.ps1 -LanIp 192.168.1.20
#
# - First run: copies backend/.env.example to backend/.env and fills the three secrets
#   with fresh random values (they never leave this computer and are not committed).
# - Every run: puts this PC's Wi-Fi/LAN IP into DJANGO_ALLOWED_HOSTS so a phone or iPad
#   on the same network can open http://<IP>:5173. Existing secrets are kept.
# Works with Windows PowerShell 5.1 and PowerShell 7.
param([string]$LanIp = '')

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root 'backend\.env'
$example = Join-Path $root 'backend\.env.example'
$utf8 = New-Object System.Text.UTF8Encoding($false)   # no BOM

function New-Secret([int]$bytes) {
    $buffer = New-Object byte[] $bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($buffer)
    $rng.Dispose()
    # URL-safe base64 without padding: only letters, digits, '-' and '_'.
    return [Convert]::ToBase64String($buffer).Replace('+', '-').Replace('/', '_').TrimEnd('=')
}

function Find-LanIp {
    try {
        $config = Get-NetIPConfiguration -ErrorAction Stop |
            Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } |
            Select-Object -First 1
        if ($config) { return @($config.IPv4Address)[0].IPAddress }
    } catch { }
    return ''
}

function Set-EnvValue([string[]]$lines, [string]$key, [string]$value, [switch]$OnlyIfEmpty) {
    $found = $false
    for ($i = 0; $i -lt $lines.Length; $i++) {
        if ($lines[$i] -match "^$key=(.*)$") {
            $found = $true
            if ($OnlyIfEmpty -and $Matches[1].Trim() -ne '') { return ,$lines }
            $lines[$i] = "$key=$value"
        }
    }
    if (-not $found) { $lines += "$key=$value" }
    return ,$lines
}

if (-not (Test-Path $envFile)) {
    Copy-Item $example $envFile
    Write-Host 'Da tao backend\.env tu backend\.env.example'
}

$lines = [string[]]([System.IO.File]::ReadAllLines($envFile, $utf8))
$lines = Set-EnvValue $lines 'DJANGO_SECRET_KEY' (New-Secret 48) -OnlyIfEmpty
$lines = Set-EnvValue $lines 'JWT_SIGNING_KEY' (New-Secret 48) -OnlyIfEmpty
$lines = Set-EnvValue $lines 'IP_HASH_SALT' (New-Secret 16) -OnlyIfEmpty

if (-not $LanIp) { $LanIp = Find-LanIp }
$hosts = 'localhost,127.0.0.1,0.0.0.0'
if ($LanIp) { $hosts = "$hosts,$LanIp" }
$lines = Set-EnvValue $lines 'DJANGO_ALLOWED_HOSTS' $hosts

[System.IO.File]::WriteAllText($envFile, (($lines -join "`n") + "`n"), $utf8)

Write-Host ''
Write-Host 'Xong. Buoc tiep theo:'
Write-Host '  docker compose -f infra/docker-compose.yml up --build'
Write-Host ''
Write-Host '  May tinh nay:      http://localhost:5173'
if ($LanIp) {
    Write-Host "  Dien thoai/iPad:  http://${LanIp}:5173  (cung mang Wi-Fi)"
} else {
    Write-Host '  Khong tim thay IP mang LAN. Chay lai voi -LanIp <IP>, xem IP bang lenh ipconfig.'
}
