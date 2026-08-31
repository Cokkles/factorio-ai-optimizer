# Phase 8I acceptance - Deterministic blueprint production insight

Version `0.8.13` adds local recipe-flow and capacity analysis directly to
Blueprint Studio. Opening, editing, and reviewing the insight never calls an AI
model or requires Factorio to be running.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
npm audit --audit-level=high
cargo test --manifest-path src-tauri/Cargo.toml
```

## Compact interaction

1. Open Blueprint Studio and confirm **Production insight** appears as one
   collapsed disclosure inside the inspector. It must not add a navigation item
   or reduce the canvas width.
2. Open the disclosure on an empty blueprint. Confirm it says **No recipes** and
   explains how to enable calculations without showing an error.
3. Import or generate a supported production blueprint. Confirm the disclosure
   reports configured machine count, modeled output, and a clearly labelled belt
   comparison.
4. Collapse the disclosure, select and edit entities, and confirm normal editor
   controls remain immediately usable.

## Flow evidence

1. Create one assembling-machine-2 with the copper-cable recipe and one with the
   electronic-circuit recipe. Confirm Copper cable is shown as a shortfall:
   180/min made and 270/min needed.
2. Select that flow row and confirm both contributing assemblers become selected
   on the canvas.
3. Add two more copper-cable assemblers and one more electronic-circuit
   assembler. Confirm the 3:2 flow changes to **Balanced** at 540/min.
4. Confirm Iron plate is identified as an external input and Electronic circuit
   as an external output rather than being mislabelled as errors.
5. Add a supported belt tier and confirm the belt comparison uses the most common
   tier present. Remove every belt and confirm it labels Yellow belt as a profile
   comparison default.

## Boundaries and regressions

1. Confirm the panel says calculations are local and that no AI request is made.
2. Confirm fluid inputs do not receive a full-belt number.
3. Confirm crafting machines without recipes are excluded and disclosed; an
   unconfigured furnace must not be treated as a crafting-machine error.
4. Confirm capacity shortfalls are warnings, not export-blocking errors.
5. Repeat save, reopen, restart recovery, import/export, drag-build, selection,
   copy/paste, undo/redo, and installed-artwork checks from Phase 8H.

## Known conservative boundary

The report compares unmodified supported recipe capacities. It does not trace
individual belt lanes or prove a physical jam, and it does not simulate inserter
throughput, modules, beacons, quality, mining patches, or fluid networks. Those
limitations must remain visible rather than being replaced with guesses.
