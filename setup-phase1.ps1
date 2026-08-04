$ErrorActionPreference = 'Stop'

$archive = Join-Path $PSScriptRoot 'factorio-ai-optimizer-phase1.tar.gz'
$destination = Join-Path $PSScriptRoot 'phase1-workspace'

if (-not (Test-Path $archive)) {
    throw "Source archive not found: $archive"
}

if (Test-Path $destination) {
    Write-Host "Removing existing workspace: $destination"
    Remove-Item -Recurse -Force $destination
}

New-Item -ItemType Directory -Path $destination | Out-Null
Write-Host 'Verifying source archive...'
$actual = (Get-FileHash -Algorithm SHA256 $archive).Hash.ToLowerInvariant()
$expected = '75c5da87a40bd14ac4d68b1cc4c18ec8d3248dbaf990ac713df424eac12366d9'
if ($actual -ne $expected) {
    throw "Checksum mismatch. Expected $expected but received $actual"
}

Write-Host 'Extracting Phase 1 source...'
tar -xzf $archive -C $destination
Write-Host "Source extracted to: $destination\factorio-ai-optimizer"
Write-Host 'Next: cd phase1-workspace\factorio-ai-optimizer; npm install; npm run test; npm run tauri dev'
