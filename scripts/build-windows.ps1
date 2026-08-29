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

Write-Host "Factorio AI Companion · Windows build preflight" -ForegroundColor DarkYellow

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
Invoke-NativeStep "Windows Tauri build" { npm run tauri build }

Write-Host "Windows bundles are under src-tauri\target\release\bundle." -ForegroundColor Green
