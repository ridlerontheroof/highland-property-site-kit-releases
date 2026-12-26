import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { down, json, mockAppFolio, type Upstream } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";

process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
const { default: app } = await import("../app");
const { setMailTransportForTests } = await import("../lib/mailer");
const { createListKeeper } = await import("../lib/listKeeper");
const availability = await import("./availability");
const { resetAvailabilityCacheForTests, prepareAvailability, getAvailabilitySnapshot, COLD_REQUEST_CAP_MS, BROWSING_GRACE_MS } = availability;
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());

const MINUTE = 60_000, HOUR = 60 * MINUTE;
let db: Awaited<ReturnType<typeof testDatabase>>;
let mail: string[] = [], now = 0;

beforeEach(async () => {
  db = await testDatabase();
  resetAvailabilityCacheForTests();
  mail = [];
  setMailTransportForTests(async (raw) => { mail.push(raw.match(/^Subject: (.*)$/m)![1]); });
  now = Date.now();
  mock.timers.enable({ apis: ["Date"], now });
});
afterEach(() => { mock.restoreAll(); mock.timers.reset(); setMailTransportForTests(null); });

const advance = (ms: number) => mock.timers.setTime((now += ms));
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
/** A fresh stand-in, counting vacancy reads. */
function appfolio(overrides: Partial<Upstream> = {}) {
  mock.restoreAll();
  return mockAppFolio(overrides);
}
const reads = (calls: string[]) => calls.filter((url) => url.includes("unit_vacancy")).length;
/** An answer that waits until released. */
function held() {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const { calls, upstream } = appfolio();
  const vacancy = upstream.vacancy;
  upstream.vacancy = async (url, init) => { await gate; return vacancy(url, init); };
  return { calls, release: () => release() };
}
const view = () => call("/api/availability");
const visit = () => call("/api/availability/refresh", {});

it("answers an allowed list at once and refreshes it for the next view", async () => {
  appfolio();
  const first = (await view()).body.updatedAt;
  advance(6 * MINUTE);
  const slow = held();
  const stale = await view();
  assert.equal(stale.status, 200);
  assert.equal(stale.body.updatedAt, first, "answered without waiting for AppFolio");
  slow.release();
  await settle();
  assert.notEqual((await view()).body.updatedAt, first);
  assert.equal(reads(slow.calls), 1);
});

it("does not read AppFolio again within five minutes", async () => {
  const { calls } = appfolio();
  await view();
  advance(4 * MINUTE);
  await view();
  await visit();
  assert.equal(reads(calls), 1);
});

it("keeps the browser's refresh request open until the refresh has finished", async () => {
  appfolio();
  await view();
  advance(6 * MINUTE);
  const slow = held();
  let finished = false;
  const request = visit().then((res) => { finished = true; return res; });
  await settle();
  assert.equal(finished, false);
  slow.release();
  assert.equal((await request).status, 204);
  assert.equal(reads(slow.calls), 1);
});

it("past the allowed age waits about three seconds, then answers as before", async () => {
  appfolio();
  await view();
  advance(BROWSING_GRACE_MS + MINUTE);
  const slow = held();
  assert.equal(COLD_REQUEST_CAP_MS, 3000);
  const started = process.hrtime.bigint();
  const res = await view();
  const waited = Number(process.hrtime.bigint() - started) / 1e6;
  assert.equal(res.status, 503);
  assert.equal(res.body.pending, true);
  assert.ok(waited > 2500 && waited < 5000, `waited ${waited} ms`);
  slow.release();
  await settle();
  assert.equal((await view()).status, 200);
});

it("never delays the health check", async () => {
  const slow = held();
  const waiting = view();
  const started = process.hrtime.bigint();
  assert.equal((await call("/api/healthz")).status, 200);
  assert.ok(Number(process.hrtime.bigint() - started) / 1e6 < 1000);
  slow.release();
  await waiting;
});

it("keeps the list through a restart or sleep, with AppFolio down", async () => {
  appfolio();
  const saved = (await view()).body;
  advance(2 * HOUR);
  resetAvailabilityCacheForTests();
  appfolio({ vacancy: down });
  const after = await view();
  assert.equal(after.status, 200);
  assert.deepEqual(after.body.units, saved.units);
  assert.equal(after.body.updatedAt, saved.updatedAt);
  await settle();
  advance(2 * HOUR + MINUTE);
  resetAvailabilityCacheForTests();
  assert.equal((await view()).status, 503, "four hours is the limit, restart or not");
});

it("never takes a failed or broken read as nothing available", async () => {
  appfolio();
  await view();
  for (const broken of [down, () => json({ unexpected: true }), () => Promise.reject(new Error("offline"))]) {
    advance(6 * MINUTE);
    appfolio({ vacancy: broken });
    await view();
    await settle();
    assert.equal((await view()).body.units.length, 2);
  }
});

/** Visits every ten minutes for `duration`, returning the statuses seen. */
async function visits(duration: number) {
  const seen: { age: number; status: number; units?: number }[] = [];
  for (let elapsed = 10 * MINUTE; elapsed <= duration; elapsed += 10 * MINUTE) {
    advance(10 * MINUTE);
    await visit();
    const res = await view();
    seen.push({ age: elapsed, status: res.status, units: res.body.units?.length });
  }
  return seen;
}

it("AppFolio down for one hour: the list stays up and nobody is alerted", async () => {
  appfolio();
  await view();
  appfolio({ vacancy: down });
  assert.ok((await visits(HOUR)).every((entry) => entry.status === 200 && entry.units === 2));
  appfolio();
  advance(10 * MINUTE);
  await visit();
  assert.deepEqual(mail, []);
});

it("AppFolio down for five hours: kept for four, one alert, one recovery message", async () => {
  appfolio();
  await view();
  appfolio({ vacancy: down });
  const seen = await visits(5 * HOUR);
  assert.ok(seen.filter((entry) => entry.age < 4 * HOUR).every((entry) => entry.status === 200 && entry.units === 2));
  assert.ok(seen.filter((entry) => entry.age >= 4 * HOUR).every((entry) => entry.status === 503 && entry.units === undefined));
  assert.equal(mail.length, 1);
  assert.match(mail[0], /at risk/);
  appfolio();
  advance(10 * MINUTE);
  assert.equal((await view()).status, 200);
  await visit();
  advance(10 * MINUTE);
  await view();
  await settle();
  assert.equal(mail.length, 2);
  assert.match(mail[1], /recovered/);
});

it("needs two failures in a row before it alerts", async () => {
  appfolio();
  await view();
  advance(3 * HOUR + 30 * MINUTE);
  appfolio({ vacancy: down });
  await view();
  await settle();
  assert.deepEqual(mail, [], "one failure");
  advance(2 * MINUTE);
  await view();
  await settle();
  assert.equal(mail.length, 1);
});

it("an idle night reads nothing, fails nothing and alerts nobody", async () => {
  const intervals = mock.method(globalThis, "setInterval");
  const { calls } = appfolio({ vacancy: down });
  prepareAvailability();
  advance(12 * HOUR);
  await settle();
  assert.equal(intervals.mock.callCount(), 0, "no timer reads the list");
  assert.equal(calls.length, 0);
  assert.deepEqual(mail, []);
  assert.deepEqual(await db.rows("availability_list"), []);
});

/** Two servers sharing one database, each with its own memory. */
function twoServers(read: () => Promise<string>) {
  process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
  const make = () => createListKeeper<string>({ read, encode: (value) => value, decode: (value) => value, freshMs: 5 * MINUTE, warnMs: 3 * HOUR, retryMs: MINUTE, leaseMs: 90_000, alerts: { atRisk: async () => { mail.push("at risk"); }, recovered: async () => { mail.push("recovered"); } }, warn: () => {} });
  return [make(), make()] as const;
}

it("two servers at once read the source once and both get the list", async () => {
  let count = 0, release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const [a, b] = twoServers(async () => { count += 1; await gate; return "list"; });
  const first = a.refreshWithin(3000);
  await settle();
  const second = b.refreshWithin(3000);
  await settle();
  release();
  assert.deepEqual(await Promise.all([first, second]), ["done", "done"]);
  assert.equal(count, 1);
  assert.equal(b.kept()!.data, "list");
});

it("two servers alert once for one incident and report recovery once", async () => {
  let failing = false;
  const [a, b] = twoServers(async () => { if (failing) throw new Error("down"); return "list"; });
  await a.refresh();
  await b.sync();
  failing = true;
  advance(3 * HOUR);
  for (const keeper of [a, b, a, b]) { await keeper.refresh().catch(() => {}); advance(2 * MINUTE); }
  assert.deepEqual(mail, ["at risk"]);
  failing = false;
  await b.refresh();
  advance(6 * MINUTE);
  await a.refresh();
  assert.deepEqual(mail, ["at risk", "recovered"]);
});

it("a server that did not read takes what another just saved", async () => {
  let version = 0;
  const [a, b] = twoServers(async () => `list ${++version}`);
  await a.refresh();
  await b.sync();
  advance(2 * MINUTE);
  await a.refresh(MINUTE);
  assert.equal(await b.refreshWithin(3000, MINUTE), "done");
  assert.equal(b.kept()!.data, "list 2");
  assert.equal(version, 2);
});

it("an abandoned claim expires, so a stopped server cannot block the others", async () => {
  let release: (value: string) => void = () => {}, count = 0;
  const [a, b] = twoServers(() => { count += 1; return count === 1 ? new Promise<string>((resolve) => { release = resolve; }) : Promise.resolve("newer"); });
  const stuck = a.refresh();
  await settle();
  await assert.rejects(b.refresh(), /another server/);
  advance(2 * MINUTE);
  await b.refresh();
  assert.equal(b.kept()!.data, "newer");
  release("older");
  await stuck;
  advance(6 * MINUTE);
  await b.sync();
  assert.equal(b.kept()!.data, "newer", "a late answer never replaces a newer list");
});

it("keeps working on one server when the database is lost", async () => {
  appfolio();
  await view();
  await db.breakAll();
  advance(6 * MINUTE);
  const slow = held();
  assert.equal((await view()).status, 200);
  slow.release();
  await settle();
  assert.equal((await getAvailabilitySnapshot())!.units.length, 2);
  assert.equal(reads(slow.calls), 1);
});
