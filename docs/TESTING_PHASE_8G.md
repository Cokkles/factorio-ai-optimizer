# Phase 8G acceptance - Unified production planning

This checkpoint combines the direct planner, conversational planner, and common
ratio reference into one Plan destination without changing the deterministic
calculation engine.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
npm audit --audit-level=high
```

## Quick Calculate

1. Open **Plan** and confirm **Quick Calculate** is selected by default.
2. Confirm the visible setup asks only for game version, final item, and output
   goal. Change each field and verify the production chain updates immediately.
3. For a solid item, choose one full belt and confirm the target reflects the
   selected belt's per-minute capacity. Change the belt under **Customize the
   calculation** and confirm the full-belt target follows it.
4. Expand Customize and change margin, machines, belt, modules, and beacons.
   Confirm these controls remain editable and the calculated plan updates.
5. Collapse Customize and confirm the selected values continue to apply.

## Ask Companion

1. Select **Ask Companion** and confirm the Companion rail appears while the
   central direct-control form is replaced by concise guidance.
2. Enter `I need 60 engines per minute with red belts and 10% margin.`
3. Confirm the interpreted request updates the same production metrics and
   chain shown in Quick Calculate.
4. Switch back to Quick Calculate and confirm the Companion-selected product,
   rate, belt, and margin remain in the controls.
5. Restart the app and confirm the last selected planning method is restored.

## References, saving, and handoff

1. Expand **Common belt, drill, and furnace ratios** and confirm values follow
   the selected belt and furnace. Change mining productivity and verify only the
   drill reference changes.
2. Save the plan and confirm it appears under **Library**, then load it and
   confirm the Plan destination opens with the saved request.
3. Select **Open Blueprint Studio** and confirm the editor opens. This button is
   a workspace handoff only; it does not claim to generate a layout from the
   plan.
4. At the 1180x720 minimum and all UI scales, confirm no primary sidebar scroll
   is introduced and Plan remains readable.
