# Verification

## Automated checks

Run from the repository root:

```text
npm test
npm run typecheck
npm run build
```

Core regression coverage includes:

- canonical 3:2 copper-cable/electronic-circuit assembler ratio;
- 30 electric mining drills per unstacked yellow belt without bonuses;
- 48 stone or 24 steel furnaces per unstacked yellow plate belt;
- shared iron demand across engine-unit dependencies;
- productivity reducing upstream demand;
- module-slot enforcement;
- fluid/belt separation;
- Space Age turbo-belt profile exposure;
- invalid request rejection; and
- data label/quantity integrity.

## Manual browser smoke test

1. Run `npm run dev`.
2. Change target, rate, profile, machine, belt, surplus, and module settings.
3. Confirm the table, resources, metrics, warnings, and advisor update.
4. Save a plan, open Saved Plans, reload it, and delete it.
5. Exercise Ratio Lab and Knowledge.
6. Refresh the page and verify browser-saved plans remain.

## Native verification

On a Windows machine with the official Tauri prerequisites:

1. Run `npm run tauri dev`.
2. Save, reload, and delete a plan to verify SQLite permissions.
3. Run `npm run tauri build`.
4. Install the generated bundle and repeat the planner/persistence smoke test.

The Linux build environment used to prepare Phase 1 does not have Rust or the
Windows native toolchain. A successful web build does not substitute for this
Windows-native verification.
