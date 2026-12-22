import "../test/env";
import assert from "node:assert/strict";
import { it } from "node:test";

const { availabilityStage, failureCategory } = await import("./availabilityBudget");
const never = () => new Promise<never>(() => {});

it("stops a stage at its deadline even when the work ignores the signal", async () => {
  await assert.rejects(availabilityStage("vacancy", 20, undefined, never), /vacancy timeout/);
});

it("stops a stage when its parent stops", async () => {
  const parent = new AbortController();
  const stage = availabilityStage("detail", 10_000, parent.signal, never);
  parent.abort(new Error("Availability overall timeout"));
  await assert.rejects(stage, /overall timeout/);
});

it("names failures without repeating upstream text", () => {
  assert.equal(failureCategory(new Error("Availability overall timeout")), "timeout");
  assert.equal(failureCategory(new Error("failed: status 503")), "http");
  assert.equal(failureCategory(new Error("Invalid AppFolio JSON payload")), "payload");
  assert.equal(failureCategory(new TypeError("fetch failed")), "network");
});
