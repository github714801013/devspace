param(
  [string]$ConfigDir = "C:\Users\Administrator\.devspace",
  [string]$TrustedProxySecretFile,
  [switch]$Restart,
  [switch]$NoRestart
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")
$cliPath = Join-Path $repoRoot "dist\cli.js"
$node = (Get-Command node.exe -ErrorAction Stop).Source

if (-not $TrustedProxySecretFile) {
  $TrustedProxySecretFile = Join-Path $ConfigDir "trusted-proxy.secret"
}

if (-not (Test-Path -LiteralPath $TrustedProxySecretFile)) {
  $secretBytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $rng.GetBytes($secretBytes)
  } finally {
    $rng.Dispose()
  }
  $secret = [Convert]::ToBase64String($secretBytes).TrimEnd("=") -replace "\+", "-" -replace "/", "_"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $TrustedProxySecretFile) | Out-Null
  Set-Content -LiteralPath $TrustedProxySecretFile -Value $secret -Encoding ASCII -NoNewline
}

$trustedProxySecret = (Get-Content -Raw -LiteralPath $TrustedProxySecretFile).Trim()
if ($trustedProxySecret.Length -lt 16) {
  throw "Trusted proxy secret must be at least 16 characters long: $TrustedProxySecretFile"
}

if (-not (Test-Path -LiteralPath $cliPath)) {
  throw "DevSpace build output was not found: $cliPath. Run npm run build before starting DevSpace."
}

$cliPathForMatch = [System.Management.Automation.WildcardPattern]::Escape($cliPath)
$restartExisting = -not $NoRestart
if ($restartExisting) {
  Get-CimInstance Win32_Process |
    Where-Object {
      $_.Name -like "node*" -and
      $_.CommandLine -like "*$cliPathForMatch*"
    } |
    ForEach-Object {
      Stop-Process -Id $_.ProcessId -Force
    }
}

$env:DEVSPACE_CONFIG_DIR = $ConfigDir
$env:DEVSPACE_TRUSTED_PROXY_HEADER_NAME = "X-DevSpace-Tunnel-Secret"
$env:DEVSPACE_TRUSTED_PROXY_HEADER_VALUE = $trustedProxySecret
Set-Location -LiteralPath $repoRoot

& $node $cliPath serve
exit $LASTEXITCODE
