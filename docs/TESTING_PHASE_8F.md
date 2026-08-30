# Phase 8F acceptance - Navigation and editor shell

This checkpoint replaces implementation-oriented navigation with a compact,
task-oriented application shell and a denser Factorio-style build inventory.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
npm audit --audit-level=high
```

## Sidebar and window behavior

1. Confirm the primary sidebar shows Plan, Blueprint Studio, Library, Live
   Companion, and More Tools without phase numbers or future-build cards.
2. Expand More Tools and open Factory Vision, Telemetry, and Technical
   boundaries. Confirm the active tool remains visibly selected.
3. At 90%, 100%, 110%, and 125% UI scale, resize to the 1180x720 minimum.
   Confirm the sidebar does not scroll and every primary destination remains
   available; shorter layouts may hide descriptions but not labels.
4. Maximize and restore the window. Confirm descriptions return when height
   permits and the main workspace remains independently scrollable.

## Blueprint build inventory

1. Focus the advanced canvas and press `E`.
2. Confirm a centered Factorio-style slot grid overlays the unchanged canvas.
3. Search and change categories; confirm the grid scrolls internally.
4. Choose an entity and confirm the menu closes, canvas focus returns, and the
   selected entity can be placed.
5. Repeat closing through Escape, Close, and backdrop click.
