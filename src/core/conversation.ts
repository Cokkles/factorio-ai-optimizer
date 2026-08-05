import { MAX_TARGET_RATE_PER_MINUTE, validatePlanRequest } from "./calculator.ts";
import { getProfile, profiles } from "./data.ts";
import type { PlanRequest, PlayerPreferences } from "./types.ts";

export type ConversationStatus = "ready" | "clarification" | "unsupported" | "error";
export type ConstraintSource = "user" | "preference" | "current-plan" | "retrieved";

export interface ParsedConstraint {
  field: keyof PlanRequest;
  label: string;
  value: string;
  source: ConstraintSource;
}

export interface ConversationResult {
  status: ConversationStatus;
  response: string;
  request: PlanRequest | null;
  constraints: ParsedConstraint[];
  assumptions: string[];
}

const productAliases: Record<string, string[]> = {
  "advanced-circuit": ["advanced circuits", "advanced circuit", "red circuits", "red circuit"],
  "automation-science-pack": ["automation science packs", "automation science", "red science packs", "red science"],
  "chemical-science-pack": ["chemical science packs", "chemical science", "blue science packs", "blue science"],
  "copper-cable": ["copper cables", "copper cable", "copper wires", "copper wire"],
  "electronic-circuit": ["electronic circuits", "electronic circuit", "green circuits", "green circuit"],
  "engine-unit": ["engine units", "engine unit", "engines", "engine"],
  inserter: ["inserters", "inserter"],
  "iron-gear-wheel": ["iron gear wheels", "iron gear wheel", "iron gears", "iron gear", "gears", "gear"],
  "logistic-science-pack": ["logistic science packs", "logistic science", "green science packs", "green science"],
  "plastic-bar": ["plastic bars", "plastic bar", "plastic"],
  "processing-unit": ["processing units", "processing unit", "blue circuits", "blue circuit"],
  "steel-plate": ["steel plates", "steel plate", "steel"],
  "stone-brick": ["stone bricks", "stone brick", "bricks", "brick"],
  sulfur: ["sulfur"],
  "sulfuric-acid": ["sulfuric acid"],
  "transport-belt": ["transport belts", "transport belt", "yellow belts", "yellow belt"]
};

const preferenceFields: Array<keyof PlayerPreferences> = ["profileId", "beltId", "assemblerId", "furnaceId", "surplusPercent"];

function addConstraint(constraints: ParsedConstraint[], field: keyof PlanRequest, label: string, value: string, source: ConstraintSource): void {
  constraints.push({ field, label, value, source });
}

function detectProfile(text: string): string | null {
  if (/\bspace[ -]?age\b/i.test(text)) return "factorio-2-space-age";
  if (/\b(?:base|vanilla)\b/i.test(text)) return "factorio-2-base";
  return null;
}

function detectProduct(text: string, profileId: string): { itemId: string | null; ambiguous: boolean } {
  if (/\b(?:circuits?|science)\b/i.test(text)) {
    const hasSpecificCircuit = /\b(?:green|red|blue|electronic|advanced|processing)\s+circuits?\b/i.test(text);
    const hasSpecificScience = /\b(?:red|green|blue|automation|logistic|chemical)\s+science(?:\s+packs?)?\b/i.test(text);
    if (!hasSpecificCircuit && !hasSpecificScience) return { itemId: null, ambiguous: true };
  }

  const profile = getProfile(profileId);
  const candidates = Object.entries(productAliases)
    .filter(([itemId]) => Boolean(profile.recipes[itemId]))
    .flatMap(([itemId, aliases]) => aliases.map((alias) => ({ itemId, alias })))
    .sort((a, b) => b.alias.length - a.alias.length);
  const normalized = text.toLowerCase();
  const match = candidates.find(({ alias }) => normalized.includes(alias));
  if (match) return { itemId: match.itemId, ambiguous: false };

  const recipeName = Object.values(profile.recipes)
    .sort((a, b) => b.itemName.length - a.itemName.length)
    .find((recipe) => normalized.includes(recipe.itemName.toLowerCase()));
  return { itemId: recipeName?.itemId ?? null, ambiguous: false };
}

function detectRate(text: string, beltItemsPerSecond: number): { rate: number | null; description: string | null } {
  const fullBelt = text.match(/\b(?:one|1|a)\s+(?:full\s+)?(?:yellow|red|blue|turbo)?\s*belt\b/i);
  if (fullBelt) return { rate: beltItemsPerSecond * 60, description: "one selected full belt" };

  const directRate = text.match(/(?:\bat\s+|\bneed\s+|\bmake\s+|\bproduce\s+)?([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:items?\s*)?(?:\/|per\s+|a\s+|each\s+)(second|seconds|sec|secs|s|minute|minutes|min|mins|m)\b/i);
  const productRate = text.match(/\b([0-9][0-9,]*(?:\.[0-9]+)?)\s+[a-z][a-z -]{0,48}?\s+per\s+(second|seconds|sec|secs|s|minute|minutes|min|mins|m)\b/i);
  const rateMatch = directRate ?? productRate;
  if (!rateMatch) return { rate: null, description: null };
  const value = Number(rateMatch[1]!.replaceAll(",", ""));
  const unit = rateMatch[2]!.toLowerCase();
  const perSecond = ["second", "seconds", "sec", "secs", "s"].includes(unit);
  return { rate: perSecond ? value * 60 : value, description: perSecond ? `${value}/second converted to items/minute` : `${value}/minute` };
}

function detectMargin(text: string): number | null {
  if (/\b(?:no|zero)\s+(?:margin|surplus|headroom|extra)\b/i.test(text)) return 0;
  const after = text.match(/([0-9]+(?:\.[0-9]+)?)\s*%\s*(?:margin|surplus|headroom|extra)/i);
  const before = text.match(/(?:margin|surplus|headroom|extra)(?:\s+(?:of|at|is))?\s*([0-9]+(?:\.[0-9]+)?)\s*%/i);
  return Number(after?.[1] ?? before?.[1] ?? Number.NaN);
}

function detectBelt(text: string, profileId: string): string | null {
  const profile = getProfile(profileId);
  const choices: Array<[RegExp, string]> = [
    [/\bturbo\s+belt/i, "turbo-transport-belt"],
    [/\bblue\s+belt/i, "express-transport-belt"],
    [/\bred\s+belt/i, "fast-transport-belt"],
    [/\byellow\s+belt/i, "transport-belt"]
  ];
  return choices.find(([pattern, id]) => pattern.test(text) && profile.belts[id])?.[1] ?? null;
}

function detectAssembler(text: string): string | null {
  if (/\b(?:assembling machine|assembler)\s*(?:3|iii)\b|\byellow assemblers?\b/i.test(text)) return "assembling-machine-3";
  if (/\b(?:assembling machine|assembler)\s*(?:2|ii)\b|\bblue assemblers?\b/i.test(text)) return "assembling-machine-2";
  if (/\b(?:assembling machine|assembler)\s*(?:1|i)\b|\bgray assemblers?\b/i.test(text)) return "assembling-machine-1";
  return null;
}

function detectFurnace(text: string): string | null {
  if (/\belectric furnaces?\b/i.test(text)) return "electric-furnace";
  if (/\bsteel furnaces?\b/i.test(text)) return "steel-furnace";
  if (/\bstone furnaces?\b/i.test(text)) return "stone-furnace";
  return null;
}

function detectDirectModules(text: string): { moduleId: string; count: number } | null {
  if (/\bno\s+(?:direct\s+)?modules?\b/i.test(text)) return { moduleId: "none", count: 0 };
  const moduleMatch = text.match(/(?:(\d+)\s+)?(?:tier\s*)?(speed|productivity|efficiency)(?:\s+module)?\s*(?:tier\s*)?([123])?(?:\s+modules?)?(?:\s+per\s+machine)?/i);
  if (!moduleMatch) return null;
  const kind = moduleMatch[2]!.toLowerCase();
  const tier = moduleMatch[3] ?? "1";
  const moduleId = tier === "1" ? `${kind}-module` : `${kind}-module-${tier}`;
  const count = moduleMatch[1] ? Number(moduleMatch[1]) : 1;
  return { moduleId, count };
}

function detectBeacons(text: string): { count: number; modulesPerBeacon: number } | null {
  const count = text.match(/\b(\d+)\s+beacons?(?:\s+per\s+machine)?\b/i);
  if (!count) return null;
  const modules = text.match(/\b(\d+)\s+(?:\w+\s+){0,3}modules?\s+(?:per|in each)\s+beacon\b/i);
  return { count: Number(count[1]), modulesPerBeacon: modules ? Number(modules[1]) : 2 };
}

function applyPreferences(current: PlanRequest, preferences: PlayerPreferences, constraints: ParsedConstraint[], assumptions: string[]): PlanRequest {
  const next = { ...current };
  if (preferences.profileId && profiles[preferences.profileId]) next.profileId = preferences.profileId;
  const profile = profiles[next.profileId] ?? profiles[current.profileId]!;
  next.profileId = profile.id;
  const safePreferences: PlayerPreferences = {
    profileId: preferences.profileId && profiles[preferences.profileId] ? preferences.profileId : undefined,
    beltId: preferences.beltId && profile.belts[preferences.beltId] ? preferences.beltId : undefined,
    assemblerId: preferences.assemblerId && profile.machines[preferences.assemblerId]?.categories.includes("crafting") ? preferences.assemblerId : undefined,
    furnaceId: preferences.furnaceId && profile.machines[preferences.furnaceId]?.categories.includes("smelting") ? preferences.furnaceId : undefined,
    surplusPercent: Number.isFinite(preferences.surplusPercent) && preferences.surplusPercent! >= 0 && preferences.surplusPercent! <= 500 ? preferences.surplusPercent : undefined
  };
  for (const field of preferenceFields) {
    const value = safePreferences[field];
    if (value === undefined) continue;
    Object.assign(next, { [field]: value });
    addConstraint(constraints, field as keyof PlanRequest, `Saved ${field}`, String(value), "preference");
  }
  if (constraints.some((item) => item.source === "preference")) assumptions.push("Saved player defaults were applied before explicit request constraints.");
  return next;
}

export function parseCompanionRequest(input: string, current: PlanRequest, preferences: PlayerPreferences = {}): ConversationResult {
  const text = input.trim();
  const constraints: ParsedConstraint[] = [];
  const assumptions: string[] = [];
  if (!text) return { status: "clarification", response: "Tell me what you want to produce and the target rate.", request: null, constraints, assumptions };
  if (/\b(?:krastorio|seablock|space exploration|pyanodon|modpack|modded)\b/i.test(text)) {
    return { status: "unsupported", response: "This build does not yet have an installed-mod data profile. Choose the supported Factorio 2.0 base or Space Age profile.", request: null, constraints, assumptions };
  }

  let next = applyPreferences(current, preferences, constraints, assumptions);
  const explicitProfile = detectProfile(text);
  if (explicitProfile) {
    next.profileId = explicitProfile;
    addConstraint(constraints, "profileId", "Game profile", profiles[explicitProfile]!.name, "user");
  }
  const profile = getProfile(next.profileId);
  const product = detectProduct(text, next.profileId);
  if (product.ambiguous) {
    return { status: "clarification", response: "Which circuit or science pack do you mean? For example: green circuits, red circuits, blue circuits, red science, green science, or blue science.", request: null, constraints, assumptions };
  }
  const refersToCurrent = /\b(?:current|this|same)\s+(?:plan|product|rate)\b/i.test(text);
  if (!product.itemId && !refersToCurrent) {
    return { status: "clarification", response: "Which supported product should I plan? Include a name such as electronic circuits, engines, or chemical science.", request: null, constraints, assumptions };
  }
  if (product.itemId) {
    next.targetItemId = product.itemId;
    addConstraint(constraints, "targetItemId", "Product", profile.itemNames[product.itemId]!, "user");
  } else {
    addConstraint(constraints, "targetItemId", "Product", profile.itemNames[next.targetItemId]!, "current-plan");
    assumptions.push("The current plan's product was retained.");
  }

  const explicitBelt = detectBelt(text, next.profileId);
  if (explicitBelt) {
    next.beltId = explicitBelt;
    addConstraint(constraints, "beltId", "Belt", getProfile(next.profileId).belts[explicitBelt]!.name, "user");
  }
  const selectedBelt = getProfile(next.profileId).belts[next.beltId] ?? Object.values(getProfile(next.profileId).belts)[0]!;
  next.beltId = selectedBelt.id;
  const rate = detectRate(text, selectedBelt.itemsPerSecond);
  if (rate.rate === null) {
    if (!refersToCurrent) return { status: "clarification", response: `What output rate do you want for ${profile.itemNames[next.targetItemId]}? You can answer in items/minute, items/second, or one full belt.`, request: null, constraints, assumptions };
    addConstraint(constraints, "targetRatePerMinute", "Rate", `${next.targetRatePerMinute}/minute`, "current-plan");
    assumptions.push("The current plan's target rate was retained.");
  } else {
    if (!Number.isFinite(rate.rate) || rate.rate <= 0 || rate.rate > MAX_TARGET_RATE_PER_MINUTE) {
      return { status: "error", response: `Target rate must be greater than zero and cannot exceed ${MAX_TARGET_RATE_PER_MINUTE.toLocaleString()} items per minute.`, request: null, constraints, assumptions };
    }
    next.targetRatePerMinute = rate.rate;
    addConstraint(constraints, "targetRatePerMinute", "Rate", rate.description!, "user");
  }

  const margin = detectMargin(text);
  if (Number.isFinite(margin)) {
    if (margin! < 0 || margin! > 500) return { status: "error", response: "Expansion margin must be between 0% and 500%.", request: null, constraints, assumptions };
    next.surplusPercent = margin!;
    addConstraint(constraints, "surplusPercent", "Expansion margin", `${margin}%`, "user");
  }
  const assembler = detectAssembler(text);
  if (assembler) {
    next.assemblerId = assembler;
    addConstraint(constraints, "assemblerId", "Assembler", getProfile(next.profileId).machines[assembler]!.name, "user");
  }
  const furnace = detectFurnace(text);
  if (furnace) {
    next.furnaceId = furnace;
    addConstraint(constraints, "furnaceId", "Furnace", getProfile(next.profileId).machines[furnace]!.name, "user");
  }
  const modules = detectDirectModules(text);
  if (modules) {
    next.moduleId = modules.moduleId;
    next.moduleCount = modules.count;
    addConstraint(constraints, "moduleId", "Direct modules", `${modules.count} × ${getProfile(next.profileId).modules[modules.moduleId]?.name ?? modules.moduleId}`, "user");
  }
  const beacons = detectBeacons(text);
  if (beacons) {
    if (modules?.moduleId && modules.moduleId !== "none" && !modules.moduleId.startsWith("productivity")) next.beaconModuleId = modules.moduleId;
    if (next.beaconModuleId === "none") next.beaconModuleId = "speed-module";
    next.beaconCount = beacons.count;
    next.beaconModulesPerBeacon = beacons.modulesPerBeacon;
    addConstraint(constraints, "beaconCount", "Beacons", `${beacons.count} per machine`, "user");
  }

  const explicitFields = new Set(constraints.filter((item) => item.source === "user").map((item) => item.field));
  for (let index = constraints.length - 1; index >= 0; index -= 1) {
    if (constraints[index]!.source === "preference" && explicitFields.has(constraints[index]!.field)) constraints.splice(index, 1);
  }
  if (!explicitFields.has("beltId") && !constraints.some((item) => item.field === "beltId" && item.source === "preference")) assumptions.push(`The current ${selectedBelt.name.toLowerCase()} selection was retained.`);
  if (!explicitFields.has("surplusPercent") && !constraints.some((item) => item.field === "surplusPercent" && item.source === "preference")) assumptions.push(`The current ${next.surplusPercent}% expansion margin was retained.`);

  try {
    validatePlanRequest(next);
  } catch (reason) {
    return {
      status: "error",
      response: reason instanceof Error ? reason.message : String(reason),
      request: null,
      constraints,
      assumptions
    };
  }

  return {
    status: "ready",
    response: `Planning ${next.targetRatePerMinute.toLocaleString()} ${getProfile(next.profileId).itemNames[next.targetItemId]} per minute. The deterministic engine will verify the full production chain.`,
    request: next,
    constraints,
    assumptions
  };
}
