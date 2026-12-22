import "../test/env";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { it } from "node:test";
import { resolveGtmCheckScript } from "./gtmCheck";
import { checkGtmTracking, EXIT } from "../../../guards/check-gtm-tracking.mjs";

const run = (...answers: Array<Response | Error>) => {
  let calls = 0;
  const fetchImpl = async () => {
    const answer = answers[Math.min(calls++, answers.length - 1)];
    if (answer instanceof Error) throw answer;
    return answer.clone();
  };
  return checkGtmTracking({ containerId: "GTM-FXTRKT7", measurementId: "G-FXTRKT7Q2W", fetchImpl, wait: async () => {} })
    .then((result) => ({ ...result, calls }));
};
const live = new Response('{"tag":"G-FXTRKT7Q2W"}');

it("finds the check script in the released kit", () => {
  assert.ok(existsSync(resolveGtmCheckScript() ?? ""));
});

it("passes a live container, also after a temporary failure", async () => {
  assert.equal((await run(live)).code, EXIT.ok);
  const retried = await run(new TypeError("fetch failed"), new Response("", { status: 503 }), live);
  assert.deepEqual([retried.code, retried.calls], [EXIT.ok, 3]);
});

it("reports 'unknown' and not a tracking failure when Google does not answer", async () => {
  assert.equal((await run(new TypeError("fetch failed"))).code, EXIT.unknown);
  assert.equal((await run(new Response("", { status: 500 }))).code, EXIT.unknown);
});

it("fails an empty, foreign or deleted container without retrying", async () => {
  for (const answer of [new Response("{}"), new Response("G-0THER0000"), new Response("", { status: 404 })]) {
    const { code, calls } = await run(answer);
    assert.deepEqual([code, calls], [EXIT.failed, 1]);
  }
});
