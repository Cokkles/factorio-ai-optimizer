import { createLiveSession, pruneLiveSession, sessionIsValid, type LiveSession } from "../core/live-session.ts";

const key = "factorio-ai-companion.live-session.v1";

export function loadLiveSession(): LiveSession {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (sessionIsValid(parsed)) return pruneLiveSession(parsed);
  } catch { /* Corrupt recovery data starts a new bounded session. */ }
  return createLiveSession(null);
}

export function saveLiveSession(session: LiveSession): LiveSession {
  const pruned = pruneLiveSession(session);
  localStorage.setItem(key, JSON.stringify(pruned));
  return pruned;
}

export function clearLiveSession(): LiveSession {
  const next = createLiveSession(null);
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}
