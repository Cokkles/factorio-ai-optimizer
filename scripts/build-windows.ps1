$ErrorActionPreference = "Stop"

Write-Host "Factorio AI Companion · Windows build preflight" -ForegroundColor DarkYellow

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22 or newer is required. Install it from https://nodejs.org/."
}

if (-not (Get-Command rustc -ErrorAction SilentlyContinue)) {
    throw "Rust stable is required. Install it from https://rustup.rs/."
}

npm ci
npm test
npm run typecheck
npm run build
npm run tauri build

Write-Host "Windows bundles are under src-tauri\target\release\bundle." -ForegroundColor Green
