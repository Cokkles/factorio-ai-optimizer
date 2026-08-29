param(
    [string]$FactorioUserData = (Join-Path $env:APPDATA "Factorio"),
    [int]$RetryCount = 0,
    [int]$StaleAfterMinutes = 10
)

$ErrorActionPreference = "Stop"
$captureDirectory = Join-Path $FactorioUserData "script-output\factorio-ai-companion"
$requestPath = Join-Path $captureDirectory "capture-request.json"
$telemetryPath = Join-Path $captureDirectory "telemetry.json"
$acknowledgementPath = Join-Path $captureDirectory "capture-ack.json"

function Write-PathState {
    param([string]$Label, [string]$Path)
    $item = Get-Item -LiteralPath $Path -ErrorAction SilentlyContinue
    if ($null -eq $item) {
        Write-Output "$Label=$Path|missing"
        return
    }
    Write-Output "$Label=$Path|bytes=$($item.Length)|modifiedUtc=$($item.LastWriteTimeUtc.ToString('o'))"
}

Write-Output "CAPTURE_DIRECTORY=$captureDirectory"
Write-PathState "REQUEST_FILE" $requestPath
Write-PathState "TELEMETRY_FILE" $telemetryPath
Write-PathState "ACK_FILE" $acknowledgementPath
Write-Output "RETRY_COUNT=$RetryCount"

if (-not (Test-Path -LiteralPath $requestPath -PathType Leaf)) {
    Write-Output "STATE=no-request"
    exit 0
}

try {
    $request = Get-Content -Raw -LiteralPath $requestPath | ConvertFrom-Json
} catch {
    Write-Output "STATE=failed"
    Write-Output "ERROR=Capture request JSON could not be parsed: $($_.Exception.Message)"
    exit 2
}

$requestId = [string]$request.requestId
$requestItem = Get-Item -LiteralPath $requestPath
$ageMinutes = ((Get-Date).ToUniversalTime() - $requestItem.LastWriteTimeUtc).TotalMinutes
Write-Output "REQUEST_ID=$requestId"
Write-Output "REQUEST_AGE_MINUTES=$ageMinutes"
Write-Output "MOD_VERSION=$($request.mod.version)"
Write-Output "SESSION_ID=$($request.game.sessionId)"
Write-Output "SURFACE=$($request.player.surface)"
Write-Output "TICK=$($request.game.tick)"
Write-Output "SELECTED=$($request.selected.name)"

if ($null -eq $request.telemetry -or $null -eq $request.telemetry.game) {
    Write-Output "STATE=failed"
    Write-Output "ERROR=The current request lacks embedded Phase 8C telemetry. Install/update companion mod 0.8.2 before testing."
    exit 3
}

if ([string]$request.telemetry.game.sessionId -ne [string]$request.game.sessionId -or [string]$request.telemetry.game.tick -ne [string]$request.game.tick) {
    Write-Output "STATE=wrong-session"
    Write-Output "ERROR=Request and embedded telemetry session/tick identities do not match."
    exit 4
}

$captureRelativePath = [string]$request.capture.path
if ($captureRelativePath -notmatch '^factorio-ai-companion/capture-[A-Za-z0-9_-]+\.png$') {
    Write-Output "STATE=failed"
    Write-Output "ERROR=Capture path is not a bounded Phase 8C request-specific PNG."
    exit 5
}

$capturePath = Join-Path $captureDirectory (Split-Path -Leaf $captureRelativePath)
Write-PathState "PNG_FILE" $capturePath

$acknowledgement = $null
if (Test-Path -LiteralPath $acknowledgementPath -PathType Leaf) {
    try { $acknowledgement = Get-Content -Raw -LiteralPath $acknowledgementPath | ConvertFrom-Json } catch { }
}

if ($null -ne $acknowledgement -and [string]$acknowledgement.requestId -eq $requestId -and [string]$acknowledgement.state -eq "accepted") {
    Write-Output "STATE=acknowledged"
    Write-Output "CLEANUP_RESULT=$(if (Test-Path -LiteralPath $capturePath) { 'temporary-png-still-present' } else { 'temporary-png-removed' })"
    exit 0
}

if ($ageMinutes -ge $StaleAfterMinutes) {
    Write-Output "STATE=stale"
    Write-Output "ERROR=The unacknowledged capture request is older than $StaleAfterMinutes minutes."
    exit 6
}

if (-not (Test-Path -LiteralPath $capturePath -PathType Leaf)) {
    Write-Output "STATE=waiting-for-png"
    exit 0
}

Write-Output "STATE=processing"
Write-Output "NEXT=The companion must validate the complete PNG, retain evidence, and write a matching acknowledgement."
