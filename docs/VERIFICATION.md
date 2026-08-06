# Verification

## Automated checks

Run from the repository root:

```text
npm test
npm run typecheck
npm run build
```

Version 0.4.0 has 57 automated tests. In addition to the retained Phase 1–3
coverage below, Phase 4 covers:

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

Use [`TESTING_PHASE_4.md`](TESTING_PHASE_4.md) for blueprint acceptance and
[`TESTING_PHASE_3.md`](TESTING_PHASE_3.md) for the retained conversational and
oversized-input regressions.

## Runtime smoke test

Start the local server:

```text
npm run dev
```

Verify that the root document responds, the Phase 4 interface renders, and the
browser console contains no uncaught error during invalid-blueprint recovery,
round-trip export, oversized planner input, and basic conversation tests.

## Native verification

On Windows with the official Tauri prerequisites:

1. Run `npm run tauri dev`.
2. Repeat the oversized-input and Companion tests.
3. Save, reload, and delete a plan to verify SQLite permissions.
4. Save, apply, override, and clear player defaults.
5. Run `npm run tauri build`.
6. Install the bundle and repeat the abbreviated smoke test.

The Linux preparation environment does not have the Windows native toolchain.
A successful web build does not substitute for Windows-native verification.
