import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { directory, down, json, mockAppFolio, vacancy } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";

process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
const { default: app } = await import("../app");
const { configureSiteRoutes } = await import("../lib/siteRoutes");
configureSiteRoutes(["home", "availableUnits", "floorPlans"].map((key) => ({ key, path: `/${key}` })) as unknown as Parameters<typeof configureSiteRoutes>[0]);
const { setMailTransportForTests } = await import("../lib/mailer");
const { BROWSING_GRACE_MS, resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());

const MINUTE = 60_000, ALL = Array.from({ length: 12 }, (_, index) => String(101 + index));
let now = 0, pings = 0, mail = 0;
beforeEach(async () => {
  await testDatabase();
  resetAvailabilityCacheForTests();
  pings = 0;
  mail = 0;
  setMailTransportForTests(async () => { mail += 1; });
  now = Date.now();
  mock.timers.enable({ apis: ["Date"], now });
});
afterEach(() => { mock.restoreAll(); mock.timers.reset(); setMailTransportForTests(null); process.env.NODE_ENV = "test"; });

/** AppFolio lists these homes. Every home stays in the Unit Directory. */
function listed(names: string[], overrides: Parameters<typeof mockAppFolio>[0] = {}) {
  mock.restoreAll();
  mockAppFolio({
    vacancy: () => json({ results: names.map((name) => vacancy(name)) }),
    directory: () => json({ results: ALL.map((name) => directory(name, { posted_to_website: names.includes(name) ? "Yes" : "No" })) }),
    listings: () => new Response("", { headers: { "content-type": "text/html" } }),
    ...overrides,
  });
  const upstream = globalThis.fetch;
  mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    if (!String(input).startsWith("https://api.indexnow.org/")) return upstream(input, init);
    pings += 1;
    return new Response("", { status: 202 });
  });
}
/** One visit after `minutes`, and the homes a visitor then sees. */
async function visit(minutes: number): Promise<string[]> {
  mock.timers.setTime((now += minutes * MINUTE));
  await call("/api/availability/refresh", {});
  const res = await call("/api/availability");
  assert.equal(res.status, 200);
  return res.body.units.map((unit: { unit: string }) => unit.unit);
}

it("over half the homes, and at least five, gone at once waits for a second read", async () => {
  listed(ALL);
  assert.equal((await visit(0)).length, 12);
  listed(ALL.slice(0, 5));
  assert.equal((await visit(6)).length, 12, "the first read is held");
  assert.equal((await visit(2)).length, 5, "the second read shows it");
});

it("a wrong empty answer never reaches visitors when the next read is right", async () => {
  listed(ALL);
  await visit(0);
  listed([]);
  assert.equal((await visit(6)).length, 12);
  listed(ALL);
  assert.equal((await visit(2)).length, 12);
  listed([]);
  assert.equal((await visit(6)).length, 12, "a later drop starts again");
  assert.equal((await visit(2)).length, 0);
});

it("a smaller change shows at once: half of them, or four of a few", async () => {
  listed(ALL);
  await visit(0);
  listed(ALL.slice(0, 6));
  assert.equal((await visit(6)).length, 6, "exactly half is not over half");
  listed(ALL.slice(0, 2));
  assert.equal((await visit(6)).length, 2, "four homes are fewer than five");
  listed([]);
  assert.deepEqual(await visit(6), [], "an empty answer clears a short list at once");
});

it("homes swapped for others count as gone", async () => {
  listed(ALL.slice(0, 6));
  await visit(0);
  listed(ALL.slice(6));
  assert.deepEqual(await visit(6), ALL.slice(0, 6));
  assert.deepEqual(await visit(2), ALL.slice(6));
});

it("a failed read between the two does not count as the second", async () => {
  listed(ALL);
  await visit(0);
  listed([]);
  await visit(6);
  listed(ALL, { vacancy: down });
  assert.equal((await visit(2)).length, 12);
  listed([]);
  assert.deepEqual(await visit(2), []);
});

it("a restart between the two reads does not start the wait again", async () => {
  listed(ALL);
  await visit(0);
  listed([]);
  assert.equal((await visit(6)).length, 12);
  resetAvailabilityCacheForTests();
  assert.deepEqual(await visit(2), []);
});

it("a held list is never shown past four hours, and nobody is told that nothing is listed", async () => {
  listed(ALL);
  await visit(0);
  listed([]);
  mock.timers.setTime((now += BROWSING_GRACE_MS + MINUTE));
  assert.equal((await call("/api/availability")).status, 503);
  assert.deepEqual(await visit(2), []);
});

it("an apartment's redirect waits for the second read that misses it", async () => {
  listed(ALL);
  await visit(0);
  listed(ALL.slice(1));
  assert.ok(!(await visit(6)).includes("101"), "it leaves the list at once");
  assert.equal((await call("/api/apartments/101")).status, 503, "not redirected after one read");
  await visit(6);
  assert.deepEqual((await call("/api/apartments/101")).body, { state: "not-listed", anyOpen: true });
});

it("search engines are told after a second matching read, once, and not about a change that went away", async () => {
  listed(ALL);
  await visit(0);
  process.env.NODE_ENV = "production";
  listed(ALL.slice(1));
  await visit(6);
  assert.equal(pings, 0, "one read");
  listed(ALL);
  await visit(6);
  await visit(6);
  assert.equal(pings, 0, "it came back");
  listed(ALL.slice(1));
  await visit(6);
  await visit(6);
  assert.equal(pings, 1, "two matching reads");
  await visit(6);
  assert.equal(pings, 1, "only once");
  assert.equal(mail, 0);
});
