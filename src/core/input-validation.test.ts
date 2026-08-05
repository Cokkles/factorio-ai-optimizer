import assert from "node:assert/strict";
import test from "node:test";
import { MAX_TARGET_RATE_PER_MINUTE } from "./calculator.ts";
import { parseNumericDraft, preserveLastValidNumber } from "./input-validation.ts";

const targetRules = {
  label: "Target rate",
  minimum: 0,
  maximum: MAX_TARGET_RATE_PER_MINUTE,
  minimumExclusive: true
};

test("target draft validation rejects the reported oversized UI value", () => {
  const parsed = parseNumericDraft("1000000001", targetRules);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.value, null);
  assert.match(parsed.error, /cannot exceed 1,000,000,000/);
});

test("invalid target drafts preserve the last valid numeric state", () => {
  for (const raw of ["0", "-1", "", "not-a-number", "1000000001", "1e309"]) {
    assert.equal(preserveLastValidNumber(900, raw, targetRules), 900, raw);
  }
  assert.equal(preserveLastValidNumber(900, "1200", targetRules), 1200);
});

test("whole-number draft rules reject fractional values", () => {
  const parsed = parseNumericDraft("1.5", { label: "Beacon count", minimum: 0, maximum: 100, whole: true });
  assert.equal(parsed.ok, false);
  assert.match(parsed.error, /whole number/);
});
