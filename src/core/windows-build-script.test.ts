import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const script = readFileSync(new URL("../../scripts/build-windows.ps1", import.meta.url), "utf8");

test("Windows installer preflight gates and emits an NSIS setup executable", () => {
  assert.match(script, /function Invoke-NativeStep/);
  assert.match(script, /if \(\$LASTEXITCODE -ne 0\)/);
  assert.match(script, /Invoke-NativeStep "Dependency installation" \{ npm ci \}/);
  assert.match(script, /Invoke-NativeStep "Automated tests" \{ npm test \}/);
  assert.match(script, /Invoke-NativeStep "TypeScript validation" \{ npm run typecheck \}/);
  assert.match(script, /Invoke-NativeStep "Web production build" \{ npm run build \}/);
  assert.match(script, /Invoke-NativeStep "Windows NSIS installer build" \{ npm run tauri build -- --bundles nsis \}/);
  assert.match(script, /bundle\\nsis\\\*setup\.exe/);
  assert.match(script, /if \(-not \$installer\)/);
});
