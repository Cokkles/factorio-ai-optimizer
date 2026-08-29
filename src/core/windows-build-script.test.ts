import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const script = readFileSync(new URL("../../scripts/build-windows.ps1", import.meta.url), "utf8");

test("Windows build preflight fails when any native build gate fails", () => {
  assert.match(script, /function Invoke-NativeStep/);
  assert.match(script, /if \(\$LASTEXITCODE -ne 0\)/);
  assert.match(script, /Invoke-NativeStep "Dependency installation" \{ npm ci \}/);
  assert.match(script, /Invoke-NativeStep "Automated tests" \{ npm test \}/);
  assert.match(script, /Invoke-NativeStep "TypeScript validation" \{ npm run typecheck \}/);
  assert.match(script, /Invoke-NativeStep "Web production build" \{ npm run build \}/);
  assert.match(script, /Invoke-NativeStep "Windows Tauri build" \{ npm run tauri build \}/);
});
