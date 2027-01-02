import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { directory, html, json, listingUid, mockAppFolio } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";

process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
const { default: app, API_LIMIT_PER_MINUTE } = await import("../app");
const { APARTMENT_LIMIT_PER_MINUTE, apartmentState, BROWSING_GRACE_MS, getAvailabilitySnapshot, resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());
let db: Awaited<ReturnType<typeof testDatabase>>;
beforeEach(async () => { db = await testDatabase(); resetAvailabilityCacheForTests(); });
/** A server that has never read a list: nothing in memory and nothing saved. */
const newSite = async () => { resetAvailabilityCacheForTests(); await db.run("DELETE FROM availability_list"); };
afterEach(() => { mock.restoreAll(); mock.timers.reset(); delete process.env.REPLIT_DEPLOYMENT; process.env.NODE_ENV = "test"; });

const empty = () => mockAppFolio({ vacancy: () => json({ results: [] }), listings: () => html("") , directory: () => json({ results: [directory("101", { posted_to_website: "No" })] }) });

it("interim prices are retired for good by the first real listing", async () => {
  empty();
  assert.equal((await call("/api/availability")).body.interimRetired, false);
  mock.restoreAll();
  await newSite();
  mockAppFolio();
  await call("/api/availability");
  await new Promise((resolve) => setTimeout(resolve, 50));
  mock.restoreAll();
  await newSite();
  empty();
  const later = await call("/api/availability");
  assert.deepEqual(later.body.units, []);
  assert.equal(later.body.interimRetired, true);
});

it("the published site ignores listings with TEST in the title, and a preview shows them", async () => {
  mockAppFolio({ detail: () => html('<h2 class="listing-detail__title">TEST please ignore</h2>') });
  assert.equal((await getAvailabilitySnapshot())!.units.length, 2);
  process.env.REPLIT_DEPLOYMENT = "1";
  process.env.NODE_ENV = "production";
  assert.equal((await getAvailabilitySnapshot())!.units.length, 0);
  assert.equal((await call("/api/availability")).body.units.length, 0);
});

const HOUR = 60 * 60 * 1000;
const later = (ms: number) => { mock.timers.reset(); mock.timers.enable({ apis: ["Date"], now: started + ms }); };
let started = 0;
const failing = () => mockAppFolio({ vacancy: () => new Response("down", { status: 503 }) });

it("keeps the last good list at 3:59 and says it cannot show it at 4:01", async () => {
  assert.equal(BROWSING_GRACE_MS, 4 * HOUR);
  mockAppFolio();
  await getAvailabilitySnapshot();
  started = Date.now();
  mock.restoreAll();
  failing();
  later(4 * HOUR - 60_000);
  const before = await call("/api/availability");
  assert.equal(before.status, 200);
  assert.equal(before.body.units.length, 2);
  later(4 * HOUR + 60_000);
  assert.equal((await call("/api/availability")).status, 503);
  assert.equal(await getAvailabilitySnapshot(), null);
  assert.deepEqual(await apartmentState("101"), { state: "unavailable" });
});

it("a successful empty answer clears the list at once, and a failed first read shows nothing", async () => {
  mockAppFolio();
  await getAvailabilitySnapshot();
  started = Date.now();
  mock.restoreAll();
  empty();
  later(6 * 60_000);
  await call("/api/availability");
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.deepEqual((await call("/api/availability")).body.units, []);
  mock.restoreAll();
  mock.timers.reset();
  resetAvailabilityCacheForTests();
  failing();
  assert.equal((await call("/api/availability")).status, 503);
});

it("opening an apartment reads it again and says what it is", async () => {
  mockAppFolio({ directory: () => json({ results: [directory("101"), directory("102"), directory("103", { posted_to_website: "No" })] }) });
  assert.equal((await call("/api/apartments/101")).body.state, "listed");
  assert.deepEqual((await call("/api/apartments/103")).body, { state: "not-listed", anyOpen: true });
  assert.equal((await call("/api/apartments/999")).status, 404);
  assert.equal((await call("/api/apartments/TOUR")).status, 404);
  started = Date.now();
  mock.restoreAll();
  empty();
  later(2 * 60_000);
  assert.equal((await call("/api/apartments/101")).body.state, "unavailable", "gone in one read only");
  later(4 * 60_000);
  assert.deepEqual((await call("/api/apartments/101")).body, { state: "not-listed", anyOpen: false }, "rented since the last read");
  mock.restoreAll();
  mock.timers.reset();
  resetAvailabilityCacheForTests();
  failing();
  assert.equal((await call("/api/apartments/101")).status, 503);
});

it("the published site holds back a listing until its page has been read", async () => {
  process.env.REPLIT_DEPLOYMENT = "1";
  process.env.NODE_ENV = "production";
  mockAppFolio({ detail: (url) => (url.includes(listingUid(2)) ? new Response("down", { status: 503 }) : html('<h2 class="listing-detail__title">Sunny home</h2>')) });
  assert.deepEqual((await getAvailabilitySnapshot())!.units.map((unit) => unit.unit), ["101"]);
  assert.deepEqual(await apartmentState("102"), { state: "unavailable" });
  mock.restoreAll();
  await newSite();
  mockAppFolio({ detail: () => new Response("down", { status: 503 }) });
  assert.equal((await call("/api/availability")).status, 503, "all waiting is not the same as nothing to rent");
});

it("guard: one visitor cannot keep asking about apartments, or about anything", async () => {
  mockAppFolio();
  const from = (address: string) => ({ "x-forwarded-for": address });
  const ask = (path: string, address: string) => call(path, undefined, from(address));
  for (let index = 0; index < APARTMENT_LIMIT_PER_MINUTE; index += 1) assert.equal((await ask("/api/apartments/101", "203.0.113.7")).status, 200);
  assert.equal((await ask("/api/apartments/101", "203.0.113.7")).status, 429);
  assert.equal((await ask("/api/apartments/101", "203.0.113.8")).status, 200, "another visitor is not affected");
  for (let index = 0; index < API_LIMIT_PER_MINUTE; index += 1) await ask("/api/nothing", "203.0.113.9");
  assert.equal((await ask("/api/nothing", "203.0.113.9")).status, 429);
});

it("guard: an oversized request body is refused", async () => {
  const post = (body: string, type: string) => call("/api/leads", body, { "content-type": type, "x-forwarded-for": "203.0.113.10" });
  assert.equal((await post(JSON.stringify({ message: "x".repeat(20_000) }), "application/json")).status, 413);
  assert.equal((await post(`message=${"x".repeat(20_000)}`, "application/x-www-form-urlencoded")).status, 413);
});

it("guard: only the right key marks the web server's calls", async () => {
  mockAppFolio();
  process.env.WEB_SERVER_KEY = "k".repeat(40);
  const ask = (key: string) => call("/api/apartments/101", undefined, { "x-forwarded-for": "203.0.113.20", "x-web-server-key": key });
  for (let index = 0; index <= APARTMENT_LIMIT_PER_MINUTE; index += 1) assert.equal((await ask("k".repeat(40))).status, 200);
  for (let index = 0; index < APARTMENT_LIMIT_PER_MINUTE; index += 1) await ask("wrong");
  assert.equal((await ask("x".repeat(40))).status, 429);
  delete process.env.WEB_SERVER_KEY;
  assert.equal((await ask("")).status, 429);
});
