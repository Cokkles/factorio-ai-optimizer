import assert from "node:assert/strict";
import test from "node:test";
import { addLiveNote, appendLiveEvent, createLiveSession, parseCaptureRequest, pruneLiveSession, reconcileLiveSession, setLiveGoal, toggleQuietMode } from "./live-session.ts";

const request = {
  schemaVersion: 1,
  kind: "factorio-ai-companion-capture-request",
  requestId: "save-1-player-1-capture-1-7200-1",
  mod: { name: "factorio-ai-companion-telemetry", version: "0.8.2", protocolVersion: 1 },
  game: { version: "2.0.77", tick: 7200, sessionId: "save-1-player-1" },
  player: { index: 1, force: "player", surface: "nauvis", position: { x: 10, y: -3 } },
  selected: { name: "assembling-machine-2", type: "assembling-machine", position: { x: 12.5, y: -2.5 } },
  capture: { path: "factorio-ai-companion/capture-1-7200-1.png", showGui: true },
  telemetry: { schemaVersion: 1, kind: "factorio-ai-companion-snapshot" }
};

test("capture request parser accepts the fixed explicit-capture contract", () => {
  assert.deepEqual(parseCaptureRequest(JSON.stringify(request)), request);
});

test("retention pruning removes expired notes and events without exceeding configured bounds", () => {
  let session = createLiveSession("save-a", new Date("2026-08-01T00:00:00Z"));
  session = addLiveNote(session, "Expired", new Date("2026-08-01T01:00:00Z"));
  session = { ...session, retentionDays: 7 };
  const pruned = pruneLiveSession(session, new Date("2026-08-10T00:00:00Z"));
  assert.equal(pruned.notes.length, 0);
  assert.equal(pruned.events.length, 0);
});

test("capture request parser normalizes omitted selection and rejects arbitrary paths", () => {
  const withoutSelection = structuredClone(request) as Record<string, unknown>;
  delete withoutSelection.selected;
  assert.equal(parseCaptureRequest(JSON.stringify(withoutSelection)).selected, null);
  assert.throws(() => parseCaptureRequest(JSON.stringify({ ...request, capture: { ...request.capture, path: "../../save.zip" } })), /unsupported field values/);
  assert.throws(() => parseCaptureRequest(JSON.stringify({ ...request, mod: { ...request.mod, protocolVersion: 99 } })), /unsupported field values/);
});

test("live session recovers the same Factorio session and rotates on a new save", () => {
  const first = createLiveSession("save-a", new Date("2026-08-10T12:00:00Z"));
  assert.equal(reconcileLiveSession(first, "save-a").id, first.id);
  assert.notEqual(reconcileLiveSession(first, "save-b").id, first.id);
});

test("goals, notes, quiet mode, and request events are bounded and deduplicated", () => {
  let session = createLiveSession("save-a", new Date("2026-08-10T12:00:00Z"));
  session = setLiveGoal(session, "Increase green circuits to 30/s", new Date("2026-08-10T12:01:00Z"));
  session = addLiveNote(session, "Keep the west-side iron input.", new Date("2026-08-10T12:02:00Z"));
  session = toggleQuietMode(session, true, new Date("2026-08-10T12:03:00Z"));
  const event = { kind: "capture" as const, occurredAt: "2026-08-10T12:04:00Z", source: "factorio-mod" as const, summary: "Captured", requestId: request.requestId, freshness: "current" as const };
  session = appendLiveEvent(session, event);
  const length = session.events.length;
  session = appendLiveEvent(session, event);
  assert.equal(session.goal, "Increase green circuits to 30/s");
  assert.equal(session.notes[0]?.text, "Keep the west-side iron input.");
  assert.equal(session.quietMode, true);
  assert.equal(session.events.length, length);
});
