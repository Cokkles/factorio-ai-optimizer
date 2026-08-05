import assert from "node:assert/strict";
import test from "node:test";
import { defaultRequest } from "./data.ts";
import { parseCompanionRequest } from "./conversation.ts";

test("conversation extracts product, per-minute rate, belt, and margin", () => {
  const result = parseCompanionRequest("I need 60 engines per minute with red belts and no margin", defaultRequest);
  assert.equal(result.status, "ready");
  assert.equal(result.request?.targetItemId, "engine-unit");
  assert.equal(result.request?.targetRatePerMinute, 60);
  assert.equal(result.request?.beltId, "fast-transport-belt");
  assert.equal(result.request?.surplusPercent, 0);
});

test("conversation converts per-second rates to per-minute rates", () => {
  const result = parseCompanionRequest("Produce 15 green circuits per second", defaultRequest);
  assert.equal(result.status, "ready");
  assert.equal(result.request?.targetRatePerMinute, 900);
});

test("conversation supports a full selected belt as the rate", () => {
  const result = parseCompanionRequest("Make one full red belt of green circuits", defaultRequest);
  assert.equal(result.status, "ready");
  assert.equal(result.request?.beltId, "fast-transport-belt");
  assert.equal(result.request?.targetRatePerMinute, 1800);
});

test("conversation switches to Space Age for a turbo-belt request", () => {
  const result = parseCompanionRequest("In Space Age make one full turbo belt of engines", defaultRequest);
  assert.equal(result.status, "ready");
  assert.equal(result.request?.profileId, "factorio-2-space-age");
  assert.equal(result.request?.targetRatePerMinute, 3600);
});

test("conversation asks for a missing rate rather than guessing", () => {
  const result = parseCompanionRequest("Plan green circuits", defaultRequest);
  assert.equal(result.status, "clarification");
  assert.equal(result.request, null);
  assert.match(result.response, /What output rate/);
});

test("conversation asks for an ambiguous product rather than guessing", () => {
  const result = parseCompanionRequest("I need 900 circuits per minute", defaultRequest);
  assert.equal(result.status, "clarification");
  assert.match(result.response, /Which circuit/);
});

test("conversation rejects unsupported mod profiles explicitly", () => {
  const result = parseCompanionRequest("In Krastorio make 60 engines per minute", defaultRequest);
  assert.equal(result.status, "unsupported");
  assert.equal(result.request, null);
});

test("conversation rejects the reported oversized target without producing a request", () => {
  const result = parseCompanionRequest("Make 1000000001 green circuits per minute", defaultRequest);
  assert.equal(result.status, "error");
  assert.equal(result.request, null);
  assert.match(result.response, /cannot exceed 1,000,000,000/);
});

test("explicit constraints override saved player preferences", () => {
  const result = parseCompanionRequest("Make 60 engines per minute with yellow belts and no margin", defaultRequest, {
    beltId: "fast-transport-belt",
    surplusPercent: 20
  });
  assert.equal(result.status, "ready");
  assert.equal(result.request?.beltId, "transport-belt");
  assert.equal(result.request?.surplusPercent, 0);
});

test("saved player preferences supply omitted optional constraints", () => {
  const result = parseCompanionRequest("Make 60 engines per minute", defaultRequest, {
    beltId: "fast-transport-belt",
    furnaceId: "electric-furnace",
    surplusPercent: 15
  });
  assert.equal(result.status, "ready");
  assert.equal(result.request?.beltId, "fast-transport-belt");
  assert.equal(result.request?.furnaceId, "electric-furnace");
  assert.equal(result.request?.surplusPercent, 15);
  assert.ok(result.assumptions.some((item) => item.includes("Saved player defaults")));
});

test("corrupt or stale player preferences are ignored safely", () => {
  const result = parseCompanionRequest("Make 60 engines per minute", defaultRequest, {
    profileId: "missing-profile",
    beltId: "missing-belt",
    assemblerId: "steel-furnace",
    furnaceId: "assembling-machine-2",
    surplusPercent: Number.NaN
  });
  assert.equal(result.status, "ready");
  assert.equal(result.request?.profileId, defaultRequest.profileId);
  assert.equal(result.request?.beltId, defaultRequest.beltId);
  assert.equal(result.request?.assemblerId, defaultRequest.assemblerId);
  assert.equal(result.request?.furnaceId, defaultRequest.furnaceId);
});

test("conversation extracts assembler, furnace, modules, and beacons", () => {
  const result = parseCompanionRequest("Make 120 red circuits per minute with assembler 3, electric furnaces, 4 speed module 3 per machine, and 8 beacons", defaultRequest);
  assert.equal(result.status, "ready");
  assert.equal(result.request?.assemblerId, "assembling-machine-3");
  assert.equal(result.request?.furnaceId, "electric-furnace");
  assert.equal(result.request?.moduleId, "speed-module-3");
  assert.equal(result.request?.moduleCount, 4);
  assert.equal(result.request?.beaconCount, 8);
});

test("the same conversation produces the same parsed request", () => {
  const input = "Make 120 blue circuits per minute with blue belts and 10% margin";
  assert.deepEqual(parseCompanionRequest(input, defaultRequest), parseCompanionRequest(input, defaultRequest));
});
