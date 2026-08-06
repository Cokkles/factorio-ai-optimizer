import type { GameProfile } from "./types.ts";

export const INSTALLED_PROFILE_SCHEMA_VERSION = 1;
export const MAX_INSTALLED_PROFILE_BYTES = 5_000_000;

export interface InstalledModRecord {
  name: string;
  version: string;
  enabled: boolean;
}

export interface InstalledProfileManifest {
  schemaVersion: 1;
  gameVersion: string;
  expansion: "base" | "space-age";
  exportedAt: string;
  mods: InstalledModRecord[];
  prototypeCounts: {
    recipes: number;
    machines: number;
    belts: number;
    modules: number;
  };
  profile?: GameProfile;
}

export interface InstalledProfileImport {
  manifest: InstalledProfileManifest;
  fingerprint: string;
  mechanicalDataReady: boolean;
  warnings: string[];
}

export class InstalledProfileImportError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
    this.name = "InstalledProfileImportError";
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function wholeNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function hash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return (result >>> 0).toString(16).padStart(8, "0");
}

function validateProfile(value: unknown): value is GameProfile {
  if (!isObject(value)) return false;
  const maps = ["itemNames", "itemKinds", "recipes", "machines", "belts", "modules", "beacons", "fuelValuesMj", "defaults"];
  return typeof value.id === "string"
    && typeof value.name === "string"
    && typeof value.gameVersion === "string"
    && (value.expansion === "base" || value.expansion === "space-age")
    && Array.isArray(value.notes)
    && maps.every((key) => isObject(value[key]));
}

export function parseInstalledProfileManifest(input: string): InstalledProfileImport {
  if (new TextEncoder().encode(input).length > MAX_INSTALLED_PROFILE_BYTES) {
    throw new InstalledProfileImportError(`Installed-profile export exceeds the ${MAX_INSTALLED_PROFILE_BYTES.toLocaleString()} byte Phase 5 limit.`, "profile-too-large");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(input); }
  catch { throw new InstalledProfileImportError("Installed-profile export is not valid JSON.", "invalid-profile-json"); }
  if (!isObject(parsed)) throw new InstalledProfileImportError("Installed-profile export must be a JSON object.", "invalid-profile-root");
  if (parsed.schemaVersion !== INSTALLED_PROFILE_SCHEMA_VERSION) throw new InstalledProfileImportError(`Unsupported installed-profile schema version: ${String(parsed.schemaVersion)}.`, "unsupported-profile-schema");
  if (typeof parsed.gameVersion !== "string" || !/^\d+\.\d+(?:\.\d+){0,2}$/.test(parsed.gameVersion)) throw new InstalledProfileImportError("Installed-profile gameVersion must use a numeric Factorio version such as 2.0.66.", "invalid-game-version");
  if (parsed.expansion !== "base" && parsed.expansion !== "space-age") throw new InstalledProfileImportError("Installed-profile expansion must be base or space-age.", "invalid-expansion");
  if (typeof parsed.exportedAt !== "string" || Number.isNaN(Date.parse(parsed.exportedAt))) throw new InstalledProfileImportError("Installed-profile exportedAt must be an ISO date and time.", "invalid-export-time");
  if (!Array.isArray(parsed.mods) || !parsed.mods.every((entry) => isObject(entry) && typeof entry.name === "string" && typeof entry.version === "string" && typeof entry.enabled === "boolean")) {
    throw new InstalledProfileImportError("Installed-profile mods must be a list of name, version, and enabled records.", "invalid-mod-list");
  }
  const prototypeCounts = parsed.prototypeCounts;
  if (!isObject(prototypeCounts) || !["recipes", "machines", "belts", "modules"].every((key) => wholeNonNegative(prototypeCounts[key]))) {
    throw new InstalledProfileImportError("Installed-profile prototypeCounts must contain non-negative whole counts.", "invalid-prototype-counts");
  }
  if (parsed.profile !== undefined && !validateProfile(parsed.profile)) throw new InstalledProfileImportError("The embedded normalized profile is incomplete and cannot become a calculation source.", "invalid-normalized-profile");

  const manifest = parsed as unknown as InstalledProfileManifest;
  const mechanicalDataReady = Boolean(manifest.profile);
  const warnings = mechanicalDataReady ? [] : [
    "The manifest identifies the installed game and mods, but contains no normalized prototype records.",
    "Curated profile calculations remain active until the prototype exporter supplies a validated profile payload."
  ];
  const fingerprintBasis = JSON.stringify({
    schemaVersion: manifest.schemaVersion,
    gameVersion: manifest.gameVersion,
    expansion: manifest.expansion,
    mods: [...manifest.mods].sort((left, right) => left.name.localeCompare(right.name)),
    prototypeCounts: manifest.prototypeCounts,
    profileId: manifest.profile?.id ?? null
  });
  return { manifest, fingerprint: `installed-${hash(fingerprintBasis)}`, mechanicalDataReady, warnings };
}
