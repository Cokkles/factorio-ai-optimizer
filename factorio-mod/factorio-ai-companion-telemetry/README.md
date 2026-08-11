# Factorio AI Companion Telemetry Mod

This optional Factorio 2.0 mod exports a bounded, read-only JSON snapshot once
per second and whenever the selected entity changes. It uses only documented
runtime APIs and writes to:

`script-output/factorio-ai-companion/telemetry.json`

The visible **Send to Companion** button takes one explicit Factorio screenshot
and writes the correlated evidence to:

- `script-output/factorio-ai-companion/capture-<player>-<tick>-<sequence>.png`
- `script-output/factorio-ai-companion/capture-request.json`

Each button press gets a unique PNG and embeds the exact same-tick telemetry in
the request. The desktop companion retries an incomplete delivery, retains the
accepted evidence, acknowledges it, and removes the temporary PNG. No
screenshot is taken until the player presses the button.

It does not read process memory, create game inputs, change entities, reveal
unexplored areas, or send network traffic. Removing the mod folder disables the
bridge without affecting the desktop planner.

The desktop app can install/update this folder on Windows through an explicit
button. For manual installation, copy the entire
`factorio-ai-companion-telemetry` folder into `%APPDATA%\Factorio\mods`, enable
it in Factorio's Mods screen, and restart Factorio.
