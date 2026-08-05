# Phase 2 testing

## Automated acceptance

From the repository root:

```powershell
npm install
npm test
npm run typecheck
npm run build
```

Expected result:

- 17 tests pass;
- TypeScript reports no errors;
- Vite creates a production bundle in `dist`.

## Browser startup

```powershell
npm run dev
```

Open <http://localhost:1420> unless Vite prints a different local address.

## Test A — invalid input regression

In **Items / minute**:

1. Enter `0`.
2. Enter `-1`.
3. Clear the field.
4. Try a malformed paste such as `abc`.
5. Enter `1000000001`.

For every case:

- the planner and companion remain visible;
- the last valid calculation remains visible;
- the invalid field has an inline error;
- no page refresh is required.

Restore `900`.

Repeat `0` and blank-field checks for **Furnace crafting speed** in Ratio Lab.

## Test B — baseline electronic circuits

Use:

| Setting | Value |
|---|---|
| Profile | Factorio 2.0 base |
| Product | Electronic circuit |
| Rate | 900/min |
| Margin | 10% |
| Assembler | Assembling machine 2 |
| Furnace | Steel furnace |
| Belt | Yellow belt |
| Direct modules | None |
| Beacons | None |

Expected:

| Result | Value |
|---|---:|
| Planned output | 990/min |
| Circuit assemblers | 11 |
| Cable assemblers | 17 |
| Copper furnaces | 40 |
| Iron furnaces | 27 |
| Expected electric draw | 4.125 MW |
| Installed electric capacity | 4.200 MW |
| Installed burner capacity | 6.030 MW |
| Copper ore | 1,485/min |
| Iron ore | 990/min |
| Coal fuel | 89.1/min |

The Phase 1 screenshot showed all machine energy together. Phase 2 intentionally
separates electric demand from burner-furnace capacity and adds coal fuel.

## Test C — electric furnace separation

Change **Furnace** to **Electric furnace**.

Expected:

- coal disappears for this circuit-only plan;
- burner capacity becomes 0 MW;
- installed electric capacity increases because furnaces are now electric.

## Test D — tiered modules

Set:

- Assembler: Assembling machine 3;
- Furnace: Electric furnace;
- Direct modules: Productivity module 3;
- Modules per machine: 4.

Expected:

- eligible assembler stages show productivity multipliers;
- the electric furnace uses only its two available slots and emits a slot-limit
  warning;
- upstream ore demand decreases;
- machine count and power change;
- a logistics product such as Transport belt reports that its final stage does
  not allow productivity, while eligible intermediates still use it.

## Test E — beacons

Restore direct modules to **None**, then choose:

- Beacon module: Speed module 1;
- Beacons per machine: 4;
- Modules per beacon: 2.

Expected:

- electronic-circuit stage speed multiplier is 2.2×;
- exact machine counts decrease;
- steel furnaces remain unaffected and show zero beacons;
- warnings explain `1.5 ÷ √4` transmission;
- an upper-bound beacon power value appears;
- the app does not claim a final spatial beacon power total.

Set beacons back to **None** afterward.

## Test F — belt capacity

With the baseline circuit plan:

- copper cable requires 2,970/min at the 10% margin;
- the belt table reports 3.3 exact yellow belts and 4 whole belts;
- average utilization is 82.5%;
- copper ore reports 1.65 exact belts, 2 whole belts, and 82.5% average
  utilization.

## Test G — mining productivity

Open **Ratio Lab** and select a yellow belt with furnace speed 2.

Expected without mining productivity:

- 30 electric drills per belt;
- 24 plate furnaces per belt;
- 120 steel furnaces per belt.

Set mining productivity to 50%.

Expected:

- drills fall to 20;
- furnace counts do not change.

## Test H — persistence compatibility

1. Save a Phase 2 plan.
2. Refresh the browser.
3. Load the saved plan.
4. Confirm module and beacon fields restore.
5. Delete the saved plan.
6. Load a plan saved during Phase 1 if one exists.

Old Phase 1 plans should load with beacon defaults set to none.

## Reporting a failure

Record:

- test letter and step;
- the values entered;
- the value displayed;
- a screenshot;
- whether a refresh was required;
- browser or desktop mode;
- output from `npm test`.

Do not alter a failing saved plan before recording it; Phase 4's formal dispute
ledger is not implemented yet.
