import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { deflate } from "pako";
import { BlueprintCodecError, decodeBlueprint, encodeBlueprint, looksLikeBlueprintInput, MAX_BLUEPRINT_INPUT_BYTES, MAX_BLUEPRINT_JSON_BYTES, MAX_BLUEPRINT_NODES, normalizeBlueprintInput, semanticallyEquivalent } from "./blueprint-codec.ts";
import { FACTORIO_2_0_66_VERSION, OFFICIAL_WIKI_BLUEPRINT_STRING, SAMPLE_BLUEPRINT_BOOK, SAMPLE_CIRCUIT_BLUEPRINT } from "./blueprint-fixtures.ts";
import type { BlueprintDocument } from "./blueprint-types.ts";

test("blueprint exchange strings decode and preserve semantic content", () => {
  const encoded = encodeBlueprint(SAMPLE_CIRCUIT_BLUEPRINT);
  const decoded = decodeBlueprint(encoded);
  assert.equal(encoded[0], "0");
  assert.equal(decoded.kind, "blueprint");
  assert.equal(decoded.sourceFormat, "exchange-string");
  assert.equal(decoded.document.blueprint?.label, "Phase 4 circuit cell");
  assert.equal((decoded.document.blueprint?.entities?.[0]?.future_extension as { preserved: boolean }).preserved, true);
  assert.ok(semanticallyEquivalent(SAMPLE_CIRCUIT_BLUEPRINT, decoded.document));
});

test("uncompressed Factorio 2.x blueprint JSON is accepted", () => {
  const decoded = decodeBlueprint(JSON.stringify(SAMPLE_BLUEPRINT_BOOK));
  assert.equal(decoded.kind, "blueprint_book");
  assert.equal(decoded.sourceFormat, "json");
  assert.equal(decoded.formatByte, null);
});

test("official game-exported wiki fixture decodes and re-encodes", () => {
  const decoded = decodeBlueprint(OFFICIAL_WIKI_BLUEPRINT_STRING);
  assert.equal(decoded.document.blueprint?.label, "hello from the changelog!");
  assert.equal(decoded.document.blueprint?.entities?.[0]?.name, "transport-belt");
  assert.ok(semanticallyEquivalent(decoded.document, decodeBlueprint(encodeBlueprint(decoded.document)).document));
});

test("game exports survive common clipboard wrappers and line wrapping", () => {
  const encoded = encodeBlueprint(SAMPLE_CIRCUIT_BLUEPRINT);
  const wrapped = `\n\uFEFF\`\`\`text\n${encoded.slice(0, 40)}\n${encoded.slice(40)}\n\`\`\`\n`;
  assert.equal(normalizeBlueprintInput(wrapped), encoded);
  assert.equal(decodeBlueprint(wrapped).document.blueprint?.label, "Phase 4 circuit cell");
  assert.equal(looksLikeBlueprintInput(wrapped), true);
  assert.equal(looksLikeBlueprintInput("0not-base64"), true);
  assert.equal(looksLikeBlueprintInput("0.8.2 release notes"), false);
});

test("object key order does not change semantic equivalence", () => {
  const reordered: BlueprintDocument = { blueprint: { version: FACTORIO_2_0_66_VERSION, label: "x", item: "blueprint", entities: [] } };
  const original: BlueprintDocument = { blueprint: { item: "blueprint", label: "x", entities: [], version: FACTORIO_2_0_66_VERSION } };
  assert.equal(semanticallyEquivalent(original, reordered), true);
});

test("array order remains semantically significant", () => {
  const first: BlueprintDocument = { blueprint: { item: "blueprint", entities: [{ entity_number: 1, name: "pipe", position: { x: 0, y: 0 } }, { entity_number: 2, name: "pipe", position: { x: 1, y: 0 } }] } };
  const second: BlueprintDocument = { blueprint: { item: "blueprint", entities: [...first.blueprint!.entities!].reverse() } };
  assert.equal(semanticallyEquivalent(first, second), false);
});

const invalidCases: Array<[string, string]> = [
  ["", "empty-input"],
  ["1AAAA", "unsupported-format-byte"],
  ["0not-base64", "invalid-base64"],
  ["0AAAA", "invalid-deflate"],
  ["{broken", "invalid-json"],
  ["{}", "invalid-root"],
  [JSON.stringify({ blueprint: {}, blueprint_book: {} }), "invalid-root"]
];

for (const [input, code] of invalidCases) {
  test(`codec rejects ${code}`, () => {
    assert.throws(() => decodeBlueprint(input), (reason) => reason instanceof BlueprintCodecError && reason.code === code);
  });
}

test("oversized source input is rejected before decoding", () => {
  const input = `0${"A".repeat(MAX_BLUEPRINT_INPUT_BYTES)}`;
  assert.throws(() => decodeBlueprint(input), (reason) => reason instanceof BlueprintCodecError && reason.code === "input-too-large");
});

test("compressed input cannot inflate beyond the decoded safety limit", () => {
  const json = JSON.stringify({ blueprint: { item: "blueprint", padding: "A".repeat(MAX_BLUEPRINT_JSON_BYTES) } });
  const exchange = `0${Buffer.from(deflate(new TextEncoder().encode(json))).toString("base64")}`;
  assert.ok(exchange.length < MAX_BLUEPRINT_INPUT_BYTES);
  assert.throws(() => decodeBlueprint(exchange), (reason) => reason instanceof BlueprintCodecError && reason.code === "decoded-too-large");
});

test("deep JSON trees are rejected deterministically", () => {
  let nested = "true";
  for (let index = 0; index < 45; index += 1) nested = `{"child":${nested}}`;
  const input = `{"blueprint":{"item":"blueprint","nested":${nested}}}`;
  assert.throws(() => decodeBlueprint(input), (reason) => reason instanceof BlueprintCodecError && reason.code === "too-deep");
});

test("excessive JSON value counts are rejected deterministically", () => {
  const input = JSON.stringify({ blueprint: { item: "blueprint", values: Array.from({ length: MAX_BLUEPRINT_NODES }, () => 0) } });
  assert.ok(input.length < MAX_BLUEPRINT_INPUT_BYTES);
  assert.throws(() => decodeBlueprint(input), (reason) => reason instanceof BlueprintCodecError && reason.code === "too-many-values");
});
