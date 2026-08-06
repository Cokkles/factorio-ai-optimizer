# Phase 5 Acceptance Testing

This checklist validates version `0.5.0`. Run it from the
`agent/phase-5-blueprint-generator` branch until Phase 5 is merged into `main`.

## 1. Update the Windows checkout

Stop the current server with `Ctrl+C`, then run:

```powershell
cd C:\Users\Brian\factorio-ai-optimizer
git fetch origin
git switch agent/phase-5-blueprint-generator
git pull --ff-only
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

Open <http://localhost:1420> and select **Blueprint Lab**.

## 2. Confirm the interface contract

Confirm at a glance:

- the engineer-and-copper-gear emblem appears in the sidebar;
- the selected tab has a copper highlight;
- editable controls are inside the warm **Editable Setup** panel;
- each editable value has a copper border and dropdown/edit affordance;
- generated values are inside the cool blue-slate **Calculated Results · Read
  Only** panel;
- the right rail labels screenshot capture and telemetry as future phases;
- the context bar shows profile, expansion, surface, freshness, and density;
- the density button switches between comfortable and compact layouts and
  persists after refresh.

## 3. Generate the baseline smelting column

Use:

| Setting | Value |
|---|---|
| Profile | Factorio 2.0 base |
| Layout | Smelting column |
| Product | Iron plate |
| Target | 450/min |
| Belt | Yellow |
| Furnace | Steel furnace |
| Modules | None |
| Direction | West → East |

Expected:

| Result | Expected |
|---|---:|
| Furnaces | 12 |
| Installed capacity | 450/min |
| Utilization | 100% |
| Electric power | 0 MW |
| Iron ore | 450/min |
| Validation | Valid |
| Blocking issues | 0 |

Coal must appear as a fuel flow. Copy the blueprint and import it into
Factorio. Confirm the furnace recipes, two belt spines, inserters, and direction.
Supply ore on one input lane and coal on the other.

## 4. Generate an electric smelting column

Keep 450/min and change the furnace to **Electric furnace**.

Expected:

- 12 electric furnaces;
- 2.160 MW installed electric demand;
- no coal flow;
- poles included in the bill of materials;
- no `unpowered-machine` diagnostic;
- Factorio accepts the copied string.

## 5. Generate an iron gear line

Use:

| Setting | Value |
|---|---|
| Layout | Iron gear line |
| Target | 180/min |
| Assembler | Assembling machine 2 |
| Belt | Yellow |
| Module | Speed module 1 |
| Modules / machine | 2 |

Expected:

- 2 configured gear assemblers;
- 4 speed modules in the bill of materials;
- installed capacity at or above 180/min;
- iron plate is the external flow;
- no blocking diagnostics.

Import and place it in Factorio. Confirm the recipe and inserted module plan.

## 6. Generate automation science

Use automation science at 45/min with assembling machine 2 and no modules.

Expected external flows:

- copper plate: 45/min;
- iron gear wheel: 45/min.

Feed the two items on separate input-belt lanes and confirm sustained output.

## 7. Generate a green-circuit cell

Use green circuits at 60/min with assembling machine 2, yellow belts, and no
modules.

Expected:

- 1 copper-cable assembler;
- 1 electronic-circuit assembler;
- both recipes visible in the analyzer evidence;
- copper cable labeled as internal transfer;
- copper plate and iron plate labeled external;
- three belt spines visible in the preview;
- validation passes.

Import it into Factorio. Supply copper plate to the outer cable input and iron
plate on the reserved lane of the transfer belt. Confirm cable reaches the
circuit assembler and circuits reach the output belt.

## 8. Direction mirroring

Generate the same gear line once west-to-east and once east-to-west.

Confirm:

- belt arrows reverse;
- the whole layout mirrors;
- recipes, modules, material counts, capacity, and validation do not change.

## 9. Safe refusal and last-valid recovery

After a valid blueprint is visible, try:

```text
0
-1
blank
not-a-number
1000000001
```

Also request 901/min on a yellow output belt.

Expected:

- the application never blanks;
- the last valid result remains visible;
- a focused inline message explains the violated bound;
- invalid input does not create a new generation ID;
- the previous valid blueprint remains copyable;
- planned mining, loader, and mall families remain disabled.

## 10. Phase 4 round-trip regression

Copy any Phase 5 blueprint, open **Blueprint Analyzer**, paste it, and analyze.

Confirm:

- semantic round trip passes;
- entity total matches the generator;
- bill of materials matches;
- recipes and modules match;
- no blocking structural diagnostic appears.

## 11. Desktop preview

With Rust, MSVC C++ Build Tools, and WebView2 installed:

```powershell
npm run tauri dev
```

Repeat the baseline smelting generation and clipboard import. Confirm settings
and density persist after closing and reopening the desktop window.

## 12. Windows installer

Build locally with:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

Alternatively run the **Windows desktop build** workflow from GitHub Actions.
Install the generated MSI or NSIS preview and confirm:

- Start-menu launch;
- branded window and icon;
- no development server is required;
- Blueprint Lab loads;
- clipboard copying works;
- uninstall does not delete the source checkout.

This preview is unsigned. Windows may show an unknown-publisher warning until a
later release adds managed signing.

## Acceptance record

Record:

- Factorio version and expansion;
- Windows version;
- browser or desktop mode;
- generator family and generation ID;
- whether placement succeeded;
- whether every recipe, module, direction, and pole was correct;
- measured one-minute output;
- screenshots of any mismatch;
- the original generated string kept locally, not posted publicly if it reveals
  private factory naming or book content.
