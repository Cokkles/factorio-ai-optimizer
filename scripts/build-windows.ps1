$ErrorActionPreference = "Stop"

function Invoke-NativeStep {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Name,
        [Parameter(Mandatory = $true)]
        [scriptblock]$Command
    )

    & $Command
    if ($LASTEXITCODE -ne 0) {
        throw "$Name failed with exit code $LASTEXITCODE."
    }
}

Write-Host "Factorio AI Companion - Windows installer build preflight" -ForegroundColor DarkYellow

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22 or newer is required. Install it from https://nodejs.org/."
}

if (-not (Get-Command rustc -ErrorAction SilentlyContinue)) {
    throw "Rust stable is required. Install it from https://rustup.rs/."
}

Invoke-NativeStep "Dependency installation" { npm ci }
Invoke-NativeStep "Automated tests" { npm test }
Invoke-NativeStep "TypeScript validation" { npm run typecheck }
Invoke-NativeStep "Web production build" { npm run build }
Invoke-NativeStep "Windows NSIS installer build" { npm run tauri build -- --bundles nsis }

$installer = Get-ChildItem "src-tauri\target\release\bundle\nsis\*setup.exe" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $installer) {
    throw "The Windows installer build completed without producing an NSIS setup executable."
}

Write-Host "Windows installer: $($installer.FullName)" -ForegroundColor Green
