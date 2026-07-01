param(
  [string]$TaskName = "DevSpace",
  [string]$HostName = "0.0.0.0",
  [int]$Port = 7676,
  [string]$BasePath = "/xxk_gpt",
  [string]$ConfigDir = "C:\Users\Administrator\.devspace",
  [string[]]$AllowedRoots = @("D:\workplace"),
  [string[]]$AllowedHosts = @("10.1.14.185", "desktop-a0287s0.tail1edb8.ts.net", "devnps.9ji.com", "api.openai.com")
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Test-Administrator {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = [Security.Principal.WindowsPrincipal]::new($identity)
  return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

if (-not (Test-Administrator)) {
  throw "Installing an AtStartup scheduled task requires an elevated PowerShell window."
}

if (-not $BasePath.StartsWith("/")) {
  throw "BasePath must start with /."
}

$repoRoot = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")
$startScript = Join-Path $PSScriptRoot "start-devspace.ps1"
$cliPath = Join-Path $repoRoot "dist\cli.js"

if (-not (Test-Path -LiteralPath $startScript)) {
  throw "Start script was not found: $startScript"
}

if (-not (Test-Path -LiteralPath $cliPath)) {
  throw "DevSpace build output was not found: $cliPath. Run npm run build first."
}

$configPath = Join-Path $ConfigDir "config.json"
New-Item -ItemType Directory -Force -Path $ConfigDir | Out-Null

$config = [ordered]@{}
if (Test-Path -LiteralPath $configPath) {
  $existing = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
  foreach ($property in $existing.PSObject.Properties) {
    $config[$property.Name] = $property.Value
  }
}

$config["host"] = $HostName
$config["port"] = $Port
$config["basePath"] = $BasePath
$config["allowedRoots"] = $AllowedRoots
$config["allowedHosts"] = $AllowedHosts

$configJson = $config | ConvertTo-Json -Depth 20
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllText($configPath, $configJson, $utf8NoBom)

$powershell = (Get-Command powershell.exe -ErrorAction Stop).Source
$argument = "-NoProfile -ExecutionPolicy Bypass -File `"$startScript`" -ConfigDir `"$ConfigDir`" -Restart"
$action = New-ScheduledTaskAction -Execute $powershell -Argument $argument -WorkingDirectory $repoRoot
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Days 365)

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Principal $principal `
  -Settings $settings `
  -Description "Start DevSpace from $repoRoot at system startup." `
  -Force | Out-Null

Write-Output "DevSpace config updated: $configPath"
Write-Output "Scheduled task installed: $TaskName"
