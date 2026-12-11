[CmdletBinding()]
param(
    [ValidateRange(1, 3600)]
    [int]$StartupTimeoutSeconds = 180
)

$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot 'backend'
$frontend = Join-Path $PSScriptRoot 'frontend'
$origins = @('http://localhost:8081', 'http://127.0.0.1:8081')
$api = 'http://127.0.0.1:8080/api'

function Get-DevSetting($name, $default) {
    foreach ($scope in 'Process', 'User', 'Machine') {
        $value = [Environment]::GetEnvironmentVariable($name, $scope)
        if (-not [string]::IsNullOrWhiteSpace($value)) { return $value }
    }
    if ($default) { return $default }
    throw "Set $name in your Windows user environment or current PowerShell session. See README.md."
}

function Start-DevServer($name, $directory, $command) {
    Start-Process -FilePath $env:ComSpec -ArgumentList '/d', '/c', $command `
        -WorkingDirectory $directory -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $logDir "$name.log") `
        -RedirectStandardError (Join-Path $logDir "$name.error.log")
}

function Wait-DevHttp($process, $url, $name, $headers = @{}, $method = 'GET') {
    $deadline = [DateTime]::UtcNow.AddSeconds($StartupTimeoutSeconds)
    do {
        if ($process.HasExited) {
            throw "$name process exited ($($process.ExitCode)). See $logDir."
        }
        try {
            return Invoke-WebRequest -UseBasicParsing -Uri $url -Headers $headers -Method $method -TimeoutSec 3
        } catch {
            $detail = $_.Exception.Message
            if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -ne 503) {
                throw "$name check failed at $url. $detail See $logDir."
            }
            Start-Sleep -Milliseconds 500
        }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "$name timed out at $url. $detail See $logDir."
}

foreach ($command in 'java.exe', 'node.exe', 'npm.cmd') {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "$command is required. See README.md." }
}
if (-not (Test-Path (Join-Path $frontend 'node_modules/.bin/vite.cmd'))) {
    throw 'Install frontend dependencies with npm.cmd --prefix frontend ci, then run Start-Dev.ps1 again.'
}
$listeners = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
foreach ($port in 8080, 8081) {
    if ($listeners.Port -contains $port) { throw "Port $port is already in use. Stop the existing server and retry." }
}

$settings = @{
    SPRING_PROFILES_ACTIVE = 'dev'
    SERVER_ADDRESS = '127.0.0.1'
    SERVER_PORT = '8080'
    CORS_ALLOWED_ORIGINS = ($origins -join ',')
    DATABASE_URL = (Get-DevSetting 'DATABASE_URL' 'jdbc:postgresql://localhost:5432/skillvia')
    DB_USERNAME = (Get-DevSetting 'DB_USERNAME' 'postgres')
    DB_PASSWORD = (Get-DevSetting 'DB_PASSWORD')
    JWT_SECRET = (Get-DevSetting 'JWT_SECRET')
    VITE_API_URL = $api
}
try {
    $keyLength = [Convert]::FromBase64String($settings.JWT_SECRET).Length
} catch {
    throw 'JWT_SECRET must be a base64-encoded key of at least 32 bytes.'
}
if ($keyLength -lt 32) { throw 'JWT_SECRET must be a base64-encoded key of at least 32 bytes.' }
if ($settings.DATABASE_URL -notmatch '^jdbc:postgresql://') { throw 'DATABASE_URL must be a PostgreSQL JDBC URL.' }

$logDir = Join-Path $PSScriptRoot '.dev-logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$previous = @{}
$servers = @()
try {
    foreach ($name in $settings.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
    }

    Write-Host "Starting Spring Boot with the dev profile. Logs are in $logDir"
    $apiProcess = Start-DevServer 'backend' $backend 'mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev'
    $servers += $apiProcess
    $health = Wait-DevHttp $apiProcess "$api/dev/health" 'Backend/database'
    if (($health.Content | ConvertFrom-Json).status -ne 'UP') { throw "Unexpected backend health response. See $logDir." }

    foreach ($origin in $origins) {
        $headers = @{
            Origin = $origin
            'Access-Control-Request-Method' = 'POST'
            'Access-Control-Request-Headers' = 'content-type'
        }
        $preflight = Wait-DevHttp $apiProcess "$api/users/login" "Login CORS for $origin" $headers 'OPTIONS'
        if ($preflight.Headers['Access-Control-Allow-Origin'] -cne $origin) {
            throw "Login CORS did not allow $origin. See $logDir."
        }
    }

    Write-Host 'Backend, PostgreSQL, and login CORS are ready. Starting Vite.'
    $webProcess = Start-DevServer 'frontend' $frontend 'npm.cmd run dev'
    $servers += $webProcess
    foreach ($origin in $origins) {
        $null = Wait-DevHttp $webProcess "$origin/login" 'Frontend login page'
    }

    Write-Host "SkillVia is ready at $($origins -join ' and '). Press Ctrl+C to stop both servers."
    while (-not $apiProcess.HasExited -and -not $webProcess.HasExited) {
        Start-Sleep -Seconds 1
    }
    throw "A development server exited. See $logDir."
} finally {
    foreach ($process in $servers) {
        if (-not $process.HasExited) { taskkill.exe /PID $process.Id /T /F | Out-Null }
        $process.Dispose()
    }
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
}
