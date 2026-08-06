# Windows Desktop Preview

Version `0.5.0` establishes a repeatable Windows desktop build while preserving
the browser development workflow for rapid testing.

## User experience target

The packaged application launches as **Factorio AI Companion** with its own
window, taskbar identity, local storage, SQLite plan database, and clipboard
workflow. Routine use of an installed build does not require a Vite server or
PowerShell command.

## Local prerequisites

- Windows 10 or 11
- Node.js 22 LTS or newer
- Rust stable with the MSVC toolchain
- Visual Studio Build Tools with **Desktop development with C++**
- Microsoft Edge WebView2 Runtime

Follow the official Tauri 2 Windows prerequisites when setting up a new build
machine.

## One-command verified build

From PowerShell in the repository:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

The script runs a clean dependency install, all deterministic tests, strict
TypeScript checking, the production web bundle, and the Tauri build.

Generated bundles are under:

```text
src-tauri\target\release\bundle\msi
src-tauri\target\release\bundle\nsis
```

## GitHub Actions preview

The **Windows desktop build** workflow can be started manually. It builds on a
clean `windows-latest` runner and uploads the MSI and NSIS outputs as a workflow
artifact. Version tags also prepare a draft prerelease.

## Signing boundary

Phase 5 preview installers are not code-signed. Windows may show an
unknown-publisher warning. Production distribution requires a managed signing
certificate, protected CI secret handling, timestamping, checksum publication,
and signed-updater policy. The project must not embed a private signing key.

## Persistence

- Browser preview uses browser local storage for generator drafts, interface
  density, and preferences.
- Tauri uses the WebView local origin for the same lightweight settings.
- Saved production plans use the existing local SQLite database in Tauri.
- A normal application upgrade must preserve user data.
- Source checkout deletion and application uninstall are separate actions.

## Native validation gate

The Linux preparation environment can test TypeScript, React bundling, codec,
generator, and documentation. It cannot substitute for a Windows-native Tauri
compile and install. A Phase 5 desktop preview is accepted only after the
Windows checklist in `TESTING_PHASE_5.md` succeeds.
