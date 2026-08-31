import type { ParsedTelemetry } from "./telemetry.ts";

export const CAPTURE_REQUEST_SCHEMA_VERSION = 1;
export const LIVE_SESSION_SCHEMA_VERSION = 1;
export const MAX_LIVE_EVENTS = 200;
export const MAX_LIVE_NOTES = 100;

export interface CaptureRequest {
  schemaVersion: typeof CAPTURE_REQUEST_SCHEMA_VERSION;
  kind: "factorio-ai-companion-capture-request";
  requestId: string;
  mod: { name: string; version: string; protocolVersion: number };
  game: { version: string; tick: number; sessionId: string };
  player: { index: number; force: string; surface: string; position: { x: number; y: number } };
  selected: null | { name: string; type: string; position: { x: number; y: number } };
  capture: { path: string; showGui: boolean };
  telemetry: Record<string, unknown>;
}

export type LiveEventKind = "session-start" | "capture" | "telemetry" | "goal" | "note" | "quiet-mode" | "blueprint-handoff";
export type EvidenceSource = "player" | "factorio-mod" | "telemetry" | "vision" | "calculated";

export interface LiveSessionEvent {
  id: string;
  kind: LiveEventKind;
  occurredAt: string;
  source: EvidenceSource;
  summary: string;
  detail?: string;
  requestId?: string;
  factorioTick?: number;
  visionObservationId?: string;
  freshness: "current" | "historical";
}

export interface LiveSessionNote {
  id: string;
  createdAt: string;
  text: string;
}

export interface LiveSession {
  schemaVersion: typeof LIVE_SESSION_SCHEMA_VERSION;
  id: string;
  factorioSessionId: string | null;
  startedAt: string;
  updatedAt: string;
  goal: string;
  quietMode: boolean;
  retentionDays: number;
  notes: LiveSessionNote[];
  events: LiveSessionEvent[];
}

export class LiveSessionError extends Error {
  readonly code: string;
  constructor(message: string, code: string) { super(message); this.name = "LiveSessionError"; this.code = code; }
}

const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const whole = (value: unknown): value is number => finite(value) && Number.isInteger(value) && value >= 0;
const position = (value: unknown): value is { x: number; y: number } => object(value) && finite(value.x) && finite(value.y);

export function parseCaptureRequest(input: string): CaptureRequest {
  let value: unknown;
  try { value = JSON.parse(input); }
  catch { throw new LiveSessionError("Capture request is not valid JSON.", "invalid-capture-json"); }
  if (!object(value)) throw new LiveSessionError("Capture request must be a JSON object.", "invalid-capture-root");
  if (!("selected" in value)) value.selected = null;
  const mod = value.mod;
  const game = value.game;
  const player = value.player;
  const selected = value.selected;
  const capture = value.capture;
  const valid = value.schemaVersion === CAPTURE_REQUEST_SCHEMA_VERSION
    && value.kind === "factorio-ai-companion-capture-request"
    && typeof value.requestId === "string" && value.requestId.length > 0 && value.requestId.length <= 256
    && object(mod) && mod.name === "factorio-ai-companion-telemetry" && typeof mod.version === "string" && mod.version.length > 0 && mod.protocolVersion === 1
    && object(game) && typeof game.version === "string" && whole(game.tick) && typeof game.sessionId === "string" && game.sessionId.length > 0
    && object(player) && whole(player.index) && typeof player.force === "string" && typeof player.surface === "string" && position(player.position)
    && (selected === null || (object(selected) && typeof selected.name === "string" && typeof selected.type === "string" && position(selected.position)))
    && object(capture) && typeof capture.path === "string" && /^factorio-ai-companion\/capture-[a-zA-Z0-9_-]+\.png$/.test(capture.path) && typeof capture.showGui === "boolean"
    && object(value.telemetry);
  if (!valid) throw new LiveSessionError("Capture request is incomplete or contains unsupported field values.", "invalid-capture-shape");
  return value as unknown as CaptureRequest;
}

export function createLiveSession(factorioSessionId: string | null, now = new Date()): LiveSession {
  const timestamp = now.toISOString();
  return {
    schemaVersion: LIVE_SESSION_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    factorioSessionId,
    startedAt: timestamp,
    updatedAt: timestamp,
    goal: "",
    quietMode: false,
    retentionDays: 14,
    notes: [],
    events: [{ id: crypto.randomUUID(), kind: "session-start", occurredAt: timestamp, source: "player", summary: "Companion session started", freshness: "historical" }]
  };
}

export function reconcileLiveSession(current: LiveSession | null, factorioSessionId: string | null, now = new Date()): LiveSession {
  if (!current || (factorioSessionId && current.factorioSessionId && current.factorioSessionId !== factorioSessionId)) return createLiveSession(factorioSessionId, now);
  return { ...current, factorioSessionId: current.factorioSessionId ?? factorioSessionId, updatedAt: now.toISOString() };
}

export function appendLiveEvent(session: LiveSession, event: Omit<LiveSessionEvent, "id">): LiveSession {
  if (event.requestId && session.events.some((entry) => entry.requestId === event.requestId && entry.kind === event.kind)) return session;
  return { ...session, updatedAt: event.occurredAt, events: [{ ...event, id: crypto.randomUUID() }, ...session.events].slice(0, MAX_LIVE_EVENTS) };
}

export function setLiveGoal(session: LiveSession, goal: string, now = new Date()): LiveSession {
  const trimmed = goal.trim().slice(0, 1_000);
  const updated = { ...session, goal: trimmed, updatedAt: now.toISOString() };
  if (!trimmed || trimmed === session.goal) return updated;
  return appendLiveEvent(updated, { kind: "goal", occurredAt: now.toISOString(), source: "player", summary: "Session goal updated", detail: trimmed, freshness: "current" });
}

export function addLiveNote(session: LiveSession, text: string, now = new Date()): LiveSession {
  const trimmed = text.trim().slice(0, 4_000);
  if (!trimmed) throw new LiveSessionError("Write a note before adding it to the session.", "empty-note");
  const note = { id: crypto.randomUUID(), createdAt: now.toISOString(), text: trimmed };
  return appendLiveEvent({ ...session, notes: [note, ...session.notes].slice(0, MAX_LIVE_NOTES) }, { kind: "note", occurredAt: note.createdAt, source: "player", summary: "Note added", detail: trimmed, freshness: "historical" });
}

export function toggleQuietMode(session: LiveSession, quietMode: boolean, now = new Date()): LiveSession {
  return appendLiveEvent({ ...session, quietMode }, { kind: "quiet-mode", occurredAt: now.toISOString(), source: "player", summary: quietMode ? "Quiet mode enabled" : "Quiet mode disabled", freshness: "current" });
}

export function pruneLiveSession(session: LiveSession, now = new Date()): LiveSession {
  const days = Math.max(1, Math.min(365, Math.floor(session.retentionDays || 14)));
  const cutoff = now.getTime() - days * 86_400_000;
  const retainedTime = (value: string) => {
    const time = new Date(value).getTime();
    return Number.isFinite(time) && time >= cutoff;
  };
  return {
    ...session,
    retentionDays: days,
    notes: session.notes.filter((note) => retainedTime(note.createdAt)).slice(0, MAX_LIVE_NOTES),
    events: session.events.filter((event) => retainedTime(event.occurredAt)).slice(0, MAX_LIVE_EVENTS)
  };
}

export function captureSummary(request: CaptureRequest, telemetry: ParsedTelemetry | null): string {
  const selected = telemetry?.snapshot.selected?.name ?? request.selected?.name;
  return selected ? `Captured current view near ${selected.replaceAll("-", " ")}` : `Captured current view on ${request.player.surface}`;
}

export function sessionIsValid(value: unknown): value is LiveSession {
  if (!object(value)) return false;
  const validNote = (note: unknown) => object(note) && typeof note.id === "string" && typeof note.createdAt === "string" && typeof note.text === "string";
  const validEvent = (event: unknown) => object(event) && typeof event.id === "string" && typeof event.kind === "string" && typeof event.occurredAt === "string" && typeof event.source === "string" && typeof event.summary === "string" && typeof event.freshness === "string";
  return value.schemaVersion === LIVE_SESSION_SCHEMA_VERSION && typeof value.id === "string" && typeof value.startedAt === "string" && typeof value.updatedAt === "string"
    && (value.factorioSessionId === null || typeof value.factorioSessionId === "string") && typeof value.goal === "string" && typeof value.quietMode === "boolean"
    && whole(value.retentionDays) && value.retentionDays >= 1 && value.retentionDays <= 365 && Array.isArray(value.notes) && value.notes.length <= MAX_LIVE_NOTES && value.notes.every(validNote)
    && Array.isArray(value.events) && value.events.length <= MAX_LIVE_EVENTS && value.events.every(validEvent);
}
