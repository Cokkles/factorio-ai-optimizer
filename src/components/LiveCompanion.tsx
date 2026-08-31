import { useEffect, useMemo, useRef, useState } from "react";
import {
  addLiveNote,
  appendLiveEvent,
  captureSummary,
  reconcileLiveSession,
  setLiveGoal,
  toggleQuietMode,
  type CaptureRequest,
  type LiveSession
} from "../core/live-session.ts";
import { parseTelemetrySnapshot, telemetryFreshness, type ParsedTelemetry } from "../core/telemetry.ts";
import { analyzePixelFrame, buildFrameSignature, type PixelFrame } from "../core/vision.ts";
import type { NativeCaptureBundle } from "../integrations/telemetry.ts";
import { clearLiveSession, loadLiveSession, saveLiveSession } from "../storage/live-session.ts";
import { listVisionObservations, saveVisionObservation, type StoredVisionObservation } from "../storage/vision.ts";

export interface LiveCaptureEnvelope {
  request: CaptureRequest;
  bundle: NativeCaptureBundle;
}

export interface CaptureDeliveryState {
  state: "idle" | "waiting" | "processing" | "delivered" | "failed";
  requestId: string | null;
  detail: string;
  attempts: number;
}

interface AcceptedCapture extends LiveCaptureEnvelope {
  telemetry: ParsedTelemetry | null;
  visionObservationId: string | null;
}

const humanize = (value: string | null | undefined) => value ? value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Unknown";

function base64Blob(value: string): Blob {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: "image/png" });
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("The Factorio screenshot could not be decoded.")); };
    image.src = url;
  });
}

async function retainCaptureEvidence(capture: LiveCaptureEnvelope): Promise<string> {
  const sourceIdentity = `capture:${capture.request.requestId}`;
  const existing = listVisionObservations().find((observation) => observation.sourceIdentity === sourceIdentity);
  if (existing) return existing.id;
  const blob = base64Blob(capture.bundle.screenshotBase64);
  const image = await loadImage(blob);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 2200 / image.naturalWidth, 1400 / image.naturalHeight);
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The local evidence canvas is unavailable.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const frame: PixelFrame = { width: pixels.width, height: pixels.height, data: pixels.data };
  const calibration = { captureWidth: image.naturalWidth, captureHeight: image.naturalHeight, uiScalePercent: 100, worldZoom: "unknown" as const };
  const observation: StoredVisionObservation = {
    id: crypto.randomUUID(),
    capturedAt: new Date(capture.bundle.screenshotModifiedAtMs).toISOString(),
    source: "Factorio · Send to Companion",
    sourceIdentity,
    sourceWidth: image.naturalWidth,
    sourceHeight: image.naturalHeight,
    crop: { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight },
    calibration,
    signature: buildFrameSignature(frame),
    analysis: analyzePixelFrame(frame, calibration),
    text: "",
    ocrConfidence: null
  };
  await saveVisionObservation(observation, blob);
  return observation.id;
}

export function LiveCompanion({ capture, delivery, onCaptureAccepted, onCaptureFailed, onOpenWorkspace, onOpenVision }: { capture: LiveCaptureEnvelope | null; delivery: CaptureDeliveryState; onCaptureAccepted: (capture: LiveCaptureEnvelope) => void; onCaptureFailed: (capture: LiveCaptureEnvelope, message: string) => void; onOpenWorkspace: () => void; onOpenVision: () => void }) {
  const [session, setSession] = useState<LiveSession>(() => loadLiveSession());
  const [goalDraft, setGoalDraft] = useState(session.goal);
  const [noteDraft, setNoteDraft] = useState("");
  const [accepted, setAccepted] = useState<AcceptedCapture | null>(null);
  const [status, setStatus] = useState("Waiting for an explicit in-game capture request. The companion is not recording continuously.");
  const [now, setNow] = useState(Date.now());
  const processing = useRef<string | null>(null);

  useEffect(() => {
    if (!capture || processing.current === capture.request.requestId) return;
    processing.current = capture.request.requestId;
    let cancelled = false;
    void (async () => {
      try {
        setStatus("Screenshot received. Verifying the matching telemetry and retaining the evidence locally…");
        const telemetry = parseTelemetrySnapshot(JSON.stringify(capture.request.telemetry));
        if (telemetry.snapshot.game.sessionId !== capture.request.game.sessionId) throw new Error("The screenshot and telemetry belong to different Factorio sessions; neither was silently combined.");
        if (telemetry.snapshot.game.tick !== capture.request.game.tick) throw new Error("The screenshot request and telemetry ticks do not match; neither was silently combined.");
        const visionObservationId = await retainCaptureEvidence(capture);
        if (cancelled) return;
        const occurredAt = new Date(capture.bundle.screenshotModifiedAtMs).toISOString();
        setSession((previous) => {
          let next = reconcileLiveSession(previous, capture.request.game.sessionId, new Date(occurredAt));
          next = appendLiveEvent(next, {
            kind: "capture",
            occurredAt,
            source: "factorio-mod",
            summary: captureSummary(capture.request, telemetry),
            detail: `${capture.request.player.surface} · ${capture.request.player.position.x.toFixed(1)}, ${capture.request.player.position.y.toFixed(1)} · exact telemetry tick ${telemetry.snapshot.game.tick}`,
            requestId: capture.request.requestId,
            factorioTick: capture.request.game.tick,
            visionObservationId,
            freshness: "current"
          });
          return saveLiveSession(next);
        });
        setAccepted({ ...capture, telemetry, visionObservationId });
        setStatus("In-game request accepted. The screenshot and matching telemetry were retained locally as one evidence event.");
        onCaptureAccepted(capture);
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : String(reason);
        if (!cancelled) {
          setStatus(`Capture request was preserved but not promoted: ${message}`);
          onCaptureFailed(capture, message);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [capture]);

  useEffect(() => { setGoalDraft(session.goal); }, [session.goal]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1_000); return () => window.clearInterval(timer); }, []);

  function updateSession(operation: (current: LiveSession) => LiveSession) {
    setSession((current) => saveLiveSession(operation(current)));
  }

  function addNote() {
    try { updateSession((current) => addLiveNote(current, noteDraft)); setNoteDraft(""); setStatus("Note added to the recoverable local session."); }
    catch (reason) { setStatus(reason instanceof Error ? reason.message : String(reason)); }
  }

  function handoff() {
    const intent = {
      createdAt: new Date().toISOString(),
      goal: session.goal,
      requestId: accepted?.request.requestId ?? null,
      selectedEntity: accepted?.telemetry?.snapshot.selected?.name ?? accepted?.request.selected?.name ?? null,
      surface: accepted?.request.player.surface ?? null,
      visionObservationId: accepted?.visionObservationId ?? null
    };
    localStorage.setItem("factorio-ai-companion.blueprint-intent.v1", JSON.stringify(intent));
    updateSession((current) => appendLiveEvent(current, { kind: "blueprint-handoff", occurredAt: intent.createdAt, source: "player", summary: "Opened a Blueprint Workspace improvement project", detail: session.goal || "No explicit goal supplied", freshness: "current" }));
    onOpenWorkspace();
  }

  const imageUrl = useMemo(() => accepted ? `data:image/png;base64,${accepted.bundle.screenshotBase64}` : "", [accepted]);
  const selected = accepted?.telemetry?.snapshot.selected;
  const evidenceFreshness = accepted ? telemetryFreshness(accepted.bundle.screenshotModifiedAtMs, now) : "stale";

  return <div className="live-page">
    <header className="page-header live-heading"><div><span className="eyebrow">PHASE 8C · RELIABLE LIVE COMPANION</span><h1>Live Session</h1><p>Current goals, explicit captures, matching telemetry, notes, and blueprint handoff in one recoverable local session.</p></div><div className={`live-state ${delivery.state === "failed" ? "failed" : accepted ? "connected" : delivery.state}`}><i />{delivery.state === "waiting" ? "Waiting for PNG" : delivery.state === "processing" ? "Processing" : delivery.state === "failed" ? "Needs attention" : accepted ? "Capture linked" : "Waiting"}</div></header>

    <section className="content-card live-toolbar"><div><span className="eyebrow">IN-GAME ACTION</span><strong>Press “Send to Companion” in Factorio</strong><small>The mod takes exactly one screenshot and writes one synchronized telemetry snapshot.</small></div><button onClick={() => updateSession((current) => toggleQuietMode(current, !current.quietMode))}>{session.quietMode ? "Disable quiet mode" : "Enable quiet mode"}</button><label>Retention<select value={session.retentionDays} onChange={(event) => updateSession((current) => ({ ...current, retentionDays: Number(event.target.value), updatedAt: new Date().toISOString() }))}><option value={1}>1 day</option><option value={7}>7 days</option><option value={14}>14 days</option><option value={30}>30 days</option></select></label></section>
    <p className={`live-status delivery-${delivery.state}`} role="status" aria-live="polite">{delivery.state === "idle" ? status : delivery.detail}{delivery.attempts > 1 && delivery.state === "waiting" ? ` · attempt ${delivery.attempts}` : ""}</p>

    <div className="live-grid">
      <section className="content-card live-evidence">
        <div className="card-heading"><div><span className="eyebrow">CURRENT EXPLICIT EVIDENCE</span><h2>{accepted ? humanize(selected?.name ?? accepted.request.selected?.name ?? "Factorio view") : "No capture yet"}</h2></div>{accepted && <span>Tick {accepted.request.game.tick.toLocaleString()}</span>}</div>
        {accepted ? <><img src={imageUrl} alt="Explicit Factorio screenshot sent to the companion" /><div className="live-evidence-facts"><span>{accepted.request.player.surface}</span><span className={`freshness-${evidenceFreshness}`}>{humanize(evidenceFreshness)} evidence</span><span>{selected?.statusName ? humanize(selected.statusName) : "No exact status"}</span><span>{selected?.recipe ? humanize(selected.recipe.name) : "No recipe reported"}</span><span>{new Date(accepted.bundle.screenshotModifiedAtMs).toLocaleTimeString()}</span></div><button className="secondary-button" onClick={onOpenVision}>Open retained evidence in Factory Vision</button></> : <div className="live-empty"><span>▣</span><strong>Capture is player-triggered</strong><p>Keep the companion running, then press the button in Factorio. This page opens automatically when the request arrives.</p></div>}
      </section>

      <section className="content-card live-context">
        <div className="card-heading"><div><span className="eyebrow">SESSION CONTEXT</span><h2>Goal & notes</h2></div><span>{session.quietMode ? "Quiet" : "Normal"}</span></div>
        <label>What are you trying to improve?<textarea rows={4} value={goalDraft} onChange={(event) => setGoalDraft(event.target.value)} placeholder="Example: Increase green circuits to 30/s while preserving the west input." /></label>
        <div className="live-actions"><button className="save-button" onClick={() => updateSession((current) => setLiveGoal(current, goalDraft))}>Save goal</button><button className="generate-button" disabled={!session.goal && !accepted} onClick={handoff}>Open improvement workspace</button></div>
        <label>Session note<textarea rows={3} value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder="Record a constraint, observation, or decision…" /></label><button className="secondary-button" onClick={addNote}>Add note</button>
        <div className="live-notes">{session.notes.slice(0, 6).map((note) => <article key={note.id}><p>{note.text}</p><time>{new Date(note.createdAt).toLocaleString()}</time></article>)}{!session.notes.length && <p>No notes yet.</p>}</div>
      </section>
    </div>

    <section className="content-card live-timeline"><div className="card-heading"><div><span className="eyebrow">RECOVERABLE TIMELINE</span><h2>Session evidence and decisions</h2></div><button onClick={() => { const next = clearLiveSession(); setSession(next); setAccepted(null); setStatus("The local session timeline was cleared. Retained Factory Vision evidence remains separately managed."); }}>Start new session</button></div><div>{session.events.slice(0, 20).map((event) => <article key={event.id} className={event.kind}><i /><div><strong>{event.summary}</strong><p>{event.detail}</p><small>{humanize(event.source)} · {event.freshness}{event.factorioTick !== undefined ? ` · tick ${event.factorioTick.toLocaleString()}` : ""}</small></div><time>{new Date(event.occurredAt).toLocaleTimeString()}</time></article>)}</div></section>

    <details className="content-card live-boundaries"><summary>Capture, retention, and advice boundaries</summary><p>Captures occur only when the in-game button is pressed. Telemetry remains local and read-only. Quiet mode suppresses future advisory interruptions, not evidence collection explicitly requested by the button. Session context is never treated as current after its Factorio session identity changes. Phase 8B prepares improvement requests; arbitrary spatial redesign remains a later optimization capability.</p></details>
  </div>;
}
