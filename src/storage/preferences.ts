import type { PlanRequest, PlayerPreferences } from "../core/types.ts";

const browserKey = "factorio-ai-optimizer.player-preferences.v1";

export function loadPlayerPreferences(): PlayerPreferences {
  try {
    const parsed = JSON.parse(localStorage.getItem(browserKey) ?? "{}") as unknown;
    return parsed && typeof parsed === "object" ? parsed as PlayerPreferences : {};
  } catch {
    return {};
  }
}

export function savePlayerPreferences(preferences: PlayerPreferences): PlayerPreferences {
  localStorage.setItem(browserKey, JSON.stringify(preferences));
  return preferences;
}

export function preferencesFromRequest(request: PlanRequest, explanationDepth: PlayerPreferences["explanationDepth"] = "detailed"): PlayerPreferences {
  return {
    profileId: request.profileId,
    beltId: request.beltId,
    assemblerId: request.assemblerId,
    furnaceId: request.furnaceId,
    surplusPercent: request.surplusPercent,
    explanationDepth
  };
}

export function clearPlayerPreferences(): PlayerPreferences {
  localStorage.removeItem(browserKey);
  return {};
}
