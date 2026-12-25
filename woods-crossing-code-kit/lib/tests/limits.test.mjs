import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import test from "node:test";
import { createApartmentSource } from "../../web/server/live-pages.mjs";
import { LIST_MAX_AGE_MS, listTooOld } from "../inventory-limits.mjs";
import { createRateLimit } from "../rate-limit.mjs";
import { fromWebServer, webServerHeaders } from "../web-server-key.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const HOUR = 60 * 60 * 1000;

test("a list is shown at 3:59 and refused at 4:01", () => {
  const at = "2030-01-01T00:00:00Z", now = Date.parse(at);
  assert.equal(LIST_MAX_AGE_MS, 4 * HOUR);
  assert.equal(listTooOld(at, now + 4 * HOUR - 60_000), false);
  assert.equal(listTooOld(at, now + 4 * HOUR + 60_000), true);
  assert.equal(listTooOld("not a date", now), true);
});

/** The online health check, run against a stand-in site whose list is this old. */
async function healthCheck(ageMs) {
  const site = createServer((_req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ units: [], updatedAt: new Date(Date.now() - ageMs).toISOString() })); });
  await new Promise((done) => site.listen(0, "127.0.0.1", done));
  const child = spawn(process.execPath, [path.join(root, "scripts/online-contract.mjs"), "appfolio.feed-health"], { env: { ...process.env, SITE_URL: `http://127.0.0.1:${site.address().port}`, API_SERVER_URL: "" }, stdio: "ignore" });
  const code = await new Promise((done) => child.once("exit", done));
  site.close();
  return code;
}

test("guard: the online health check uses the site's four hours", async () => {
  assert.equal(await healthCheck(3 * HOUR), 0);
  assert.notEqual(await healthCheck(4 * HOUR + 60_000), 0);
});

test("the web server's limit counts each visitor and starts again after a minute", () => {
  let now = 0;
  const allow = createRateLimit({ max: 2, now: () => now });
  assert.deepEqual([allow("a"), allow("a"), allow("a"), allow("b")], [true, true, false, true]);
  now = 60_000;
  assert.equal(allow("a"), true);
});

test("the web server asks the API once for the same apartment within a few seconds", async () => {
  let now = 0, calls = 0;
  const read = createApartmentSource({ apiOrigin: "https://x.invalid", now: () => now, fetchImpl: async () => { calls += 1; return { json: async () => ({ state: calls === 1 ? "unknown" : "not-listed" }) }; } });
  assert.deepEqual(await Promise.all([read("1"), read("1")]), [{ state: "unknown" }, { state: "unknown" }]);
  assert.equal(calls, 1);
  now = 10_000;
  assert.equal((await read("1")).state, "not-listed");
});

test("guard: a short or missing key marks nothing", () => {
  assert.equal(fromWebServer("short", "short"), false);
  assert.equal(fromWebServer(undefined, undefined), false);
  assert.deepEqual(webServerHeaders("short"), {});
  assert.equal(fromWebServer("a".repeat(32), "a".repeat(32)), true);
});
