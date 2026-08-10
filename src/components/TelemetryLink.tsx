import { useCallback, useEffect, useMemo, useState } from "react";
import {
  compareVisionWithTelemetry,
  parseTelemetrySnapshot,
  telemetryFreshness,
  type ParsedTelemetry,
  type TelemetryFreshness
} from "../core/telemetry.ts";
import { installNativeTelemetryMod, nativeTelemetryAvailable, readNativeTelemetry } from "../integrations/telemetry.ts";
import { listVisionObservations } from "../storage/vision.ts";

type LinkState = "disconnected" | "connecting" | "live" | "degraded" | "paused";

interface TimelineEntry {
  key: string;
  tick: number;
  receivedAt: number;
  selected: string;
  status: string;
}

const humanize = (value: string | null | undefined) => value ? value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Unknown";
const number = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
const coordinate = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
const freshnessLabel: Record<TelemetryFreshness, string> = { current: "Live", recent: "Delayed", stale: "Stale" };

export function TelemetryLink() {
  const desktop = nativeTelemetryAvailable();
  const [parsed, setParsed] = useState<ParsedTelemetry | null>(null);
  const [modifiedAtMs, setModifiedAtMs] = useState(0);
  const [sourcePath, setSourcePath] = useState("");
  const [linkState, setLinkState] = useState<LinkState>(desktop ? "connecting" : "disconnected");
  const [autoRefresh, setAutoRefresh] = useState(desktop);
  const [status, setStatus] = useState(desktop ? "Looking for the local Factorio telemetry file…" : "Open the packaged desktop app for automatic telemetry, or import a snapshot below.");
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);

  const accept = useCallback((contents: string, modified: number, path: string) => {
    try {
      const next = parseTelemetrySnapshot(contents);
      setParsed(next);
      setModifiedAtMs(modified);
      setSourcePath(path);
      setLinkState("live");
      setError("");
      setStatus(`Handshake accepted from ${next.snapshot.mod.name} ${next.snapshot.mod.version}.`);
      const selected = next.snapshot.selected;
      const entry: TimelineEntry = {
        key: `${next.snapshot.game.sessionId}:${next.snapshot.game.tick}`,
        tick: next.snapshot.game.tick,
        receivedAt: modified,
        selected: selected?.name ?? "No selection",
        status: selected?.statusName ?? "unknown"
      };
      setTimeline((previous) => [entry, ...previous.filter((item) => item.key !== entry.key)].slice(0, 30));
    } catch (reason) {
      setLinkState("degraded");
      setError(reason instanceof Error ? reason.message : String(reason));
      setStatus("The last valid telemetry snapshot is preserved; the newest file was rejected.");
    }
  }, []);

  const poll = useCallback(async (announce = false) => {
    if (!desktop) return;
    try {
      if (announce) setStatus("Refreshing the local telemetry snapshot…");
      const file = await readNativeTelemetry();
      accept(file.contents, file.modifiedAtMs, file.path);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setLinkState((current) => current === "live" || current === "degraded" ? "degraded" : "disconnected");
      setError((current) => current ? message : "");
      setStatus((current) => current.startsWith("Telemetry mod ")
        ? current
        : "No current telemetry file. Install/enable the mod, load a save, then return here; any last valid snapshot remains visible.");
    }
  }, [accept, desktop]);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!autoRefresh || !desktop) return;
    void poll();
    const timer = window.setInterval(() => void poll(), 1_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, desktop, poll]);

  async function installMod() {
    try {
      setError("");
      setStatus("Installing the read-only companion mod…");
      const result = await installNativeTelemetryMod();
      setStatus(`Telemetry mod ${result.version} installed to ${result.path}. Enable it in Factorio and restart/load the save.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }

  async function importFile(file: File | undefined) {
    if (!file) return;
    accept(await file.text(), file.lastModified || Date.now(), file.name);
    setAutoRefresh(false);
    setLinkState("paused");
    setStatus("Manual telemetry snapshot loaded. Automatic polling is paused.");
  }

  const snapshot = parsed?.snapshot ?? null;
  const freshness = telemetryFreshness(modifiedAtMs, now);
  const latestVision = useMemo(() => listVisionObservations()[0] ?? null, [snapshot?.game.tick]);
  const comparison = snapshot ? compareVisionWithTelemetry(snapshot, latestVision, now) : null;
  const selected = snapshot?.selected ?? null;

  return <div className="telemetry-page">
    <header className="page-header telemetry-heading"><div><span className="eyebrow">PHASE 7 · STRUCTURED EVIDENCE</span><h1>Telemetry Link</h1><p>Exact, read-only Factorio context through a local companion mod. No game control and no hidden recording.</p></div><div className={`telemetry-live-chip ${linkState} ${freshness}`}><i />{linkState === "live" ? freshnessLabel[freshness] : humanize(linkState)}</div></header>

    <section className="content-card telemetry-toolbar">
      <button className="generate-button" onClick={installMod} disabled={!desktop}>Install / update companion mod</button>
      <button className="copy-blueprint-button" onClick={() => void poll(true)} disabled={!desktop}>Refresh now</button>
      <button className="telemetry-pause" onClick={() => { setAutoRefresh((value) => !value); setLinkState(autoRefresh ? "paused" : "connecting"); }} disabled={!desktop}>{autoRefresh ? "Pause live link" : "Resume live link"}</button>
      <label className="file-button">Import snapshot<input type="file" accept="application/json,.json" onChange={(event) => void importFile(event.target.files?.[0])} /></label>
    </section>
    <p className="telemetry-status">{status}</p>
    {error && <div className="error-banner" role="alert">{error}</div>}

    {!snapshot ? <section className="telemetry-empty content-card"><span>⌁</span><h2>Waiting for Factorio</h2><p>Install the mod, enable <strong>Factorio AI Companion Telemetry</strong> in Factorio's Mods screen, restart/load a save, then hover an entity. The planner, Blueprint Lab, and Factory Vision remain available without this connection.</p><small>Expected Windows path: %APPDATA%\Factorio\script-output\factorio-ai-companion\telemetry.json</small></section> : <>
      <section className="telemetry-metrics">
        <article><span>Handshake</span><strong>Schema {snapshot.schemaVersion}</strong><em>Protocol {snapshot.mod.protocolVersion} · {snapshot.mod.version}</em></article>
        <article><span>Factorio</span><strong>{snapshot.game.version}</strong><em>Tick {number(snapshot.game.tick)}</em></article>
        <article className={freshness === "stale" ? "metric-fail" : "metric-pass"}><span>Evidence</span><strong>{freshnessLabel[freshness]}</strong><em>{new Date(modifiedAtMs).toLocaleTimeString()}</em></article>
        <article><span>Profile</span><strong>{parsed?.profileFingerprint.slice(-8) ?? "Unknown"}</strong><em>{snapshot.profile.mods.length} active mods</em></article>
      </section>

      <div className="telemetry-grid">
        <section className="editable-card telemetry-selected">
          <div className="section-title editable-title"><div><span className="section-icon">⌖</span><span><span className="eyebrow">FACTORIO SELECTION</span><h2>Exact entity state</h2></span></div><span className="edit-hint">Read only</span></div>
          {selected ? <>
            <div className="selected-identity"><div><span>{selected.type.slice(0, 2).toUpperCase()}</span></div><div><strong>{humanize(selected.name)}</strong><small>{humanize(selected.quality)} quality · unit {selected.unitNumber ?? "untracked"}</small></div><em className={`entity-state ${selected.statusName === "working" ? "working" : ""}`}>{humanize(selected.statusName)}</em></div>
            <dl className="telemetry-facts">
              <div><dt>Recipe</dt><dd>{selected.recipe ? humanize(selected.recipe.name) : "None / not applicable"}</dd></div>
              <div><dt>Position</dt><dd>{coordinate(selected.position.x)}, {coordinate(selected.position.y)} · {snapshot.player.surface}</dd></div>
              <div><dt>Direction</dt><dd>{humanize(selected.directionName)} ({selected.direction})</dd></div>
              <div><dt>Footprint</dt><dd>{selected.tileWidth && selected.tileHeight ? `${selected.tileWidth} × ${selected.tileHeight} tiles` : "Not exposed"}</dd></div>
              <div><dt>Power</dt><dd>{selected.electricConnected === null ? "Not applicable" : selected.electricConnected ? `Connected${selected.electricNetworkId ? ` · network ${selected.electricNetworkId}` : ""}` : "Disconnected"}</dd></div>
              <div><dt>Circuit</dt><dd>{selected.disabledByControlBehavior === null ? "Not applicable" : selected.disabledByControlBehavior ? "Disabled by control behavior" : "Not circuit-disabled"}</dd></div>
              {selected.beltShape && <div><dt>Belt shape</dt><dd>{humanize(selected.beltShape)}</dd></div>}
              {selected.pickupPosition && selected.dropPosition && <div><dt>Inserter reach</dt><dd>{coordinate(selected.pickupPosition.x)}, {coordinate(selected.pickupPosition.y)} → {coordinate(selected.dropPosition.x)}, {coordinate(selected.dropPosition.y)}</dd></div>}
            </dl>
            <div className="telemetry-modules"><span>Installed modules</span>{selected.modules.length ? selected.modules.map((module) => <b key={`${module.name}-${module.quality}`}>{module.count}× {humanize(module.name)} <small>{humanize(module.quality)}</small></b>) : <em>None reported</em>}</div>
          </> : <div className="telemetry-no-selection"><strong>No entity selected</strong><p>Hover a machine, belt, inserter, pole, train, or other factory entity in Factorio. The mod exports the selection immediately.</p></div>}
        </section>

        <section className="calculated-card telemetry-context">
          <div className="section-title calculated-title"><div><span className="section-icon">▤</span><span><span className="eyebrow">FORCE CONTEXT</span><h2>Current factory facts</h2></span></div><span className="locked-chip">{snapshot.player.force}</span></div>
          <div className="context-facts"><article><span>Research</span><strong>{snapshot.force.research ? humanize(snapshot.force.research.name) : "No active research"}</strong><small>{snapshot.force.research ? `${(snapshot.force.research.progress * 100).toFixed(1)}% complete` : "Queue state not inferred"}</small></article><article><span>Trains on surface</span><strong>{snapshot.force.trainCount ?? "Unknown"}</strong><small>{snapshot.player.surface}</small></article><article><span>Active alerts</span><strong>{snapshot.force.alertCount ?? "Unknown"}</strong><small>Player-visible alert groups</small></article><article><span>Surfaces</span><strong>{snapshot.surfaces.length}</strong><small>{snapshot.surfaces.map((surface) => surface.name).slice(0, 3).join(" · ")}</small></article></div>
          <div className="production-columns"><ProductionList title="Top produced totals" rows={snapshot.force.production.topInputs} /><ProductionList title="Top consumed totals" rows={snapshot.force.production.topOutputs} /></div>
        </section>
      </div>

      <div className="telemetry-lower-grid">
        <section className={`content-card evidence-comparison ${comparison?.agreement ?? "unavailable"}`}><div className="card-heading"><div><span className="eyebrow">CROSS-EVIDENCE CHECK</span><h2>{comparison?.label}</h2></div><span>{comparison?.agreement}</span></div><p>{comparison?.detail}</p><small>Only current OCR with an exact supported entity name is compared. A mismatch is preserved; it is never silently reconciled.</small></section>
        <section className="content-card telemetry-timeline"><div className="card-heading"><div><span className="eyebrow">BOUNDED SESSION RETENTION</span><h2>Recent samples</h2></div><span>{timeline.length}/30</span></div><div>{timeline.slice(0, 8).map((entry) => <article key={entry.key}><i /><div><strong>{humanize(entry.selected)}</strong><small>{humanize(entry.status)} · tick {number(entry.tick)}</small></div><time>{new Date(entry.receivedAt).toLocaleTimeString()}</time></article>)}</div></section>
      </div>
      <details className="content-card telemetry-provenance"><summary>Connection provenance and boundaries</summary><p><strong>Source:</strong> {sourcePath}</p><p><strong>Capabilities:</strong> {snapshot.capabilities.join(" · ")}</p><p><strong>Limits:</strong> This phase reports the selected entity and bounded force context. It does not yet reconstruct the whole factory graph, calculate live belt utilization, correlate screen pixels to world tiles automatically, or control Factorio.</p></details>
    </>}
  </div>;
}

function ProductionList({ title, rows }: { title: string; rows: Array<{ name: string; count: number }> }) {
  return <div><span>{title}</span>{rows.length ? rows.slice(0, 8).map((row) => <article key={row.name}><strong>{humanize(row.name)}</strong><em>{number(row.count)}</em></article>) : <p>No recorded totals yet.</p>}</div>;
}
