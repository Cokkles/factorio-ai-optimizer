import { Deflate, Inflate } from "pako";
import type { BlueprintDocument, BlueprintRootKind, DecodedBlueprint, JsonObject, JsonValue } from "./blueprint-types.ts";

export const MAX_BLUEPRINT_INPUT_BYTES = 2_000_000;
export const MAX_BLUEPRINT_JSON_BYTES = 20_000_000;
export const MAX_BLUEPRINT_DEPTH = 40;
export const MAX_BLUEPRINT_NODES = 250_000;

export class BlueprintCodecError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
    this.name = "BlueprintCodecError";
  }
}

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export function normalizeBlueprintInput(input: string): string {
  let normalized = input.trim().replace(/^\uFEFF/, "");
  const fenced = normalized.match(/^```(?:json|text)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) normalized = fenced[1]!.trim();
  if ((normalized.startsWith('"') && normalized.endsWith('"')) || (normalized.startsWith("'") && normalized.endsWith("'"))) {
    const quote = normalized[0];
    const body = normalized.slice(1, -1);
    normalized = quote === '"' ? (() => {
      try { return JSON.parse(normalized) as string; }
      catch { return body; }
    })() : body;
  }
  if (normalized.startsWith("0")) normalized = `0${normalized.slice(1).replace(/\s+/g, "")}`;
  return normalized;
}

export function looksLikeBlueprintInput(input: string): boolean {
  const normalized = normalizeBlueprintInput(input);
  if (/^0[A-Za-z0-9+/]{12,}={0,2}$/.test(normalized)) return true;
  if (/^0[A-Za-z0-9+/_=-]{8,}$/.test(normalized)) return true;
  if (!normalized.startsWith("{")) return false;
  return /"(?:blueprint|blueprint_book|deconstruction_planner|upgrade_planner)"\s*:/.test(normalized.slice(0, 4_096));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 32_768;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 !== 0) {
    throw new BlueprintCodecError("The blueprint body is not valid base64.", "invalid-base64");
  }
  try {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }
  catch {
    throw new BlueprintCodecError("The blueprint body is not valid base64.", "invalid-base64");
  }
}

function inflateBounded(bytes: Uint8Array): Uint8Array {
  const inflate = new Inflate({ chunkSize: 64 * 1024 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  inflate.onData = (chunk) => {
    size += chunk.length;
    if (size > MAX_BLUEPRINT_JSON_BYTES) {
      throw new BlueprintCodecError(`Decoded blueprint exceeds the ${MAX_BLUEPRINT_JSON_BYTES.toLocaleString()} byte safety limit.`, "decoded-too-large");
    }
    chunks.push(chunk);
  };
  try { inflate.push(bytes, true); }
  catch (reason) {
    if (reason instanceof BlueprintCodecError) throw reason;
    throw new BlueprintCodecError("The blueprint body could not be decompressed as zlib data.", "invalid-deflate");
  }
  if (inflate.err) throw new BlueprintCodecError(`The blueprint body could not be decompressed: ${inflate.msg || "invalid zlib data"}.`, "invalid-deflate");
  const output = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  return output;
}

function deflate(bytes: Uint8Array): Uint8Array {
  const deflate = new Deflate({ level: 9 });
  deflate.push(bytes, true);
  if (deflate.err) throw new BlueprintCodecError(`Blueprint compression failed: ${deflate.msg || "unknown compression error"}.`, "encode-failed");
  return deflate.result;
}

function validateTree(value: unknown): asserts value is JsonValue {
  let nodes = 0;
  const visit = (current: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_BLUEPRINT_NODES) throw new BlueprintCodecError("Blueprint JSON contains too many values to analyze safely.", "too-many-values");
    if (depth > MAX_BLUEPRINT_DEPTH) throw new BlueprintCodecError("Blueprint JSON nesting is deeper than the supported safety limit.", "too-deep");
    if (current === null || typeof current === "string" || typeof current === "boolean") return;
    if (typeof current === "number") {
      if (!Number.isFinite(current)) throw new BlueprintCodecError("Blueprint JSON contains a non-finite number.", "invalid-number");
      return;
    }
    if (Array.isArray(current)) { for (const entry of current) visit(entry, depth + 1); return; }
    if (isObject(current)) { for (const entry of Object.values(current)) visit(entry, depth + 1); return; }
    throw new BlueprintCodecError("Blueprint JSON contains an unsupported value.", "invalid-json-value");
  };
  visit(value, 0);
}

function rootKind(document: Record<string, unknown>): BlueprintRootKind {
  const kinds: BlueprintRootKind[] = ["blueprint", "blueprint_book", "deconstruction_planner", "upgrade_planner"];
  const present = kinds.filter((kind) => isObject(document[kind]));
  if (present.length !== 1) {
    throw new BlueprintCodecError("Blueprint JSON must contain exactly one blueprint, blueprint_book, deconstruction_planner, or upgrade_planner root.", "invalid-root");
  }
  return present[0]!;
}

function parseDocument(json: string): { document: BlueprintDocument; kind: BlueprintRootKind } {
  let parsed: unknown;
  try { parsed = JSON.parse(json); }
  catch { throw new BlueprintCodecError("The decoded blueprint is not valid JSON.", "invalid-json"); }
  validateTree(parsed);
  if (!isObject(parsed)) throw new BlueprintCodecError("Blueprint JSON must be an object.", "invalid-root");
  return { document: parsed as BlueprintDocument, kind: rootKind(parsed) };
}

export function decodeBlueprint(input: string): DecodedBlueprint {
  const trimmed = normalizeBlueprintInput(input);
  const inputBytes = encoder.encode(trimmed).length;
  if (!trimmed) throw new BlueprintCodecError("Paste a Factorio blueprint string or blueprint JSON first.", "empty-input");
  if (inputBytes > MAX_BLUEPRINT_INPUT_BYTES) {
    throw new BlueprintCodecError(`Blueprint input exceeds the ${MAX_BLUEPRINT_INPUT_BYTES.toLocaleString()} byte safety limit.`, "input-too-large");
  }

  if (trimmed.startsWith("{")) {
    const decodedBytes = encoder.encode(trimmed).length;
    if (decodedBytes > MAX_BLUEPRINT_JSON_BYTES) throw new BlueprintCodecError("Blueprint JSON exceeds the decoded safety limit.", "decoded-too-large");
    const { document, kind } = parseDocument(trimmed);
    return { document, kind, sourceFormat: "json", formatByte: null, encodedBytes: inputBytes, decodedBytes };
  }

  if (trimmed[0] !== "0") {
    throw new BlueprintCodecError(`Unsupported blueprint format byte “${trimmed[0]}”. Factorio 2.x exchange strings use format byte 0.`, "unsupported-format-byte");
  }
  const compressed = base64ToBytes(trimmed.slice(1));
  const inflated = inflateBounded(compressed);
  let json: string;
  try { json = decoder.decode(inflated); }
  catch { throw new BlueprintCodecError("The decoded blueprint is not valid UTF-8 text.", "invalid-utf8"); }
  const { document, kind } = parseDocument(json);
  return { document, kind, sourceFormat: "exchange-string", formatByte: "0", encodedBytes: inputBytes, decodedBytes: inflated.length };
}

export function encodeBlueprint(document: BlueprintDocument): string {
  validateTree(document);
  rootKind(document);
  const jsonBytes = encoder.encode(JSON.stringify(document));
  if (jsonBytes.length > MAX_BLUEPRINT_JSON_BYTES) throw new BlueprintCodecError("Blueprint JSON exceeds the encoded safety limit.", "decoded-too-large");
  return `0${bytesToBase64(deflate(jsonBytes))}`;
}

function canonicalize(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize((value as JsonObject)[key]!)]));
  }
  return value;
}

export function semanticallyEquivalent(left: BlueprintDocument, right: BlueprintDocument): boolean {
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right));
}
