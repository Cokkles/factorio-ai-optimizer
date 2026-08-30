# Project delivery rules

- For Windows testing handoffs, build and provide the versioned NSIS `.exe`
  installer. Do not ask the user to run a development server or background
  `tauri dev` process unless they explicitly request developer-mode debugging.
- Run the automated test, typecheck, and production-build gates before
  packaging the installer.
- Report the installer path, version, file size, and SHA-256 checksum.

