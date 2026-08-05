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
- deterministic equality and stable calculation keys;
- zero, negative, non-finite, and oversized target rejection;
- productivity reducing upstream demand and skipping ineligible recipes;
- tiered module-slot enforcement and the 20% energy floor;
- Factorio 2.0 square-root beacon diminishing returns;
- burner coal demand and electric/fuel power separation;
- whole-belt counts and utilization;
- mining productivity effects on drill count;
- fluid/belt separation;
- Space Age turbo-belt profile exposure;
- invalid request rejection; and
- data label/quantity integrity.

## Manual browser smoke test

Use the complete checklist in [`TESTING_PHASE_2.md`](TESTING_PHASE_2.md). It
includes invalid input, baseline circuit values, burner/electric separation,
tiered modules, beacons, belt utilization, mining productivity, and persistence.

## Native verification

On a Windows machine with the official Tauri prerequisites:

1. Run `npm run tauri dev`.
2. Save, reload, and delete a plan to verify SQLite permissions.
3. Run `npm run tauri build`.
4. Install the generated bundle and repeat the planner/persistence smoke test.

The Linux build environment used to prepare Phase 2 does not have Rust or the
Windows native toolchain. A successful web build does not substitute for this
Windows-native verification.
