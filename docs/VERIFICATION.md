# Verification

## Automated checks

Run from the repository root:

```text
npm test
npm run typecheck
npm run build
```

Version 0.7.0 has 88 automated tests. Phase 7 adds coverage for:

- schema/protocol handshakes and stable active-mod fingerprints;
- corrupt, incomplete, incompatible, and oversized telemetry rejection;
- impossible exact-state values and incomplete inserter endpoints;
- Lua-omitted nullable field normalization without weakening required fields;
- live, delayed, and stale telemetry boundaries; and
- supported visual-identity extraction plus corroborated, conflict, stale, and
  unavailable cross-evidence outcomes.

Phase 6 coverage remains in place for:

- bounded industrial-screen classification without exact-entity overclaiming;
- incomplete-region rejection;
- current, recent, and stale observation boundaries;
- source-resolution crop-coordinate mapping;
- comparable-source/crop gating and spatial change signatures;
- OCR enlargement, contrast normalization, and dark-tooltip inversion;
- supported Factorio tooltip entity/status interpretation;
- declared capture/UI-scale/world-zoom calibration;
- evaluation-fixture schema, provenance, explicit-unknown expectations, and
  bundled offline OCR asset presence.

Phase 5 coverage remains in place for:

- deterministic generation IDs and exchange strings;
- steel/electric smelting capacity, fuel, power, and pole coverage;
- assembler recipes, modules, and bills of materials;
- automation-science external flow rates;
- green-circuit cable/circuit rows and internal transfer evidence;
- mirrored positions and reversed belt directions;
- one-belt input/output and 64-machine bounds;
- disabled-family refusal and last-valid invalid-rate boundaries;
- installed-profile schema, fingerprints, readiness, corrupt input, and size
  limits.

Retained Phase 4 coverage includes:

- exchange-string zlib/base64 and raw JSON decoding;
- format-byte, base64, zlib, UTF-8, JSON, root, size, depth, and value limits;
- unknown-field-preserving semantic round trips;
- a public game-exported string from the official Factorio wiki/changelog;
- Factorio map-version decoding;
- nested books and embedded planner traversal;
- entity, tile, and requested-item bills of materials;
- legacy connections and Factorio 2.x wire tuples;
- profile-backed unmodified production estimates;
- duplicate IDs, invalid directions, exact-center overlaps, dangling wires,
  profile mismatch, pole coverage, and open inserter endpoints; and
- standalone planner handling.

Retained calculator/conversation coverage includes:

- canonical 3:2 cable/circuit ratio;
- shared dependency aggregation;
- mining and furnace ratios;
- tiered modules, productivity restrictions, and energy floor;
- Factorio 2.0 beacon diminishing returns;
- burner fuel and electric/fuel power separation;
- belt utilization, fluids, and Space Age turbo-belt exposure;
- deterministic calculation equality and stable keys;
- zero, negative, blank, malformed, non-finite, and oversized numeric drafts;
- exact `1000000001` last-valid-state preservation;
- per-minute, per-second, and full-belt language parsing;
- product, profile, belt, machine, margin, module, and beacon extraction;
- missing and ambiguous constraint clarification;
- unsupported mod contexts;
- preference application and direct-instruction precedence;
- stale or corrupt preference rejection;
- exact `1000000001` conversational rejection; and
- deterministic parser equality.

## Manual browser smoke test

Use [`TESTING_PHASE_7.md`](TESTING_PHASE_7.md) for telemetry acceptance,
[`TESTING_PHASE_6.md`](TESTING_PHASE_6.md) for manual-vision regression,
[`TESTING_PHASE_5.md`](TESTING_PHASE_5.md) for generated-blueprint regression,
[`TESTING_PHASE_4.md`](TESTING_PHASE_4.md) for analyzer regression, and
[`TESTING_PHASE_3.md`](TESTING_PHASE_3.md) for the retained conversational and
oversized-input regressions.

## Runtime smoke test

Start the local server:

```text
npm run dev
```

Verify that the root document and bundled OCR assets respond, Factory Vision
and Telemetry Link render, and the browser console contains no uncaught error during file import,
crop analysis, history restore, OCR, invalid-blueprint recovery, round-trip
export, oversized planner input, and basic conversation tests.

The Phase 6 preparation pass additionally recovered the synthetic tooltip text
`Assembling machine 2`, `Status: Working`, and `Recipe` using Tesseract with the
bundled local English model. This proves the packaged model is readable; it does
not replace real Factorio/Windows OCR acceptance.

## Native verification

On Windows with the official Tauri prerequisites:

1. Run `npm run tauri dev`.
2. Repeat the oversized-input and Companion tests.
3. Save, reload, and delete a plan to verify SQLite permissions.
4. Save, apply, override, and clear player defaults.
5. Run `npm run tauri build`.
6. Generate and copy a Phase 5 blueprint inside the desktop shell.
7. Complete the Phase 6 native picker, high-resolution crop, calibration,
   retained-history, and offline-OCR matrix.
8. Complete the Phase 7 mod install, handshake, exact selection, stale/restart,
   conflict, and optional-mod fallback matrix.
9. Install the release bundle, confirm no blank console remains, and repeat the
   abbreviated smoke test after restarting the app.

The Linux preparation environment does not have the Windows native toolchain or
Factorio runtime. A successful web build and parsed fixture do not substitute
for Windows/Factorio acceptance.
