import "../test/env";
import assert from "node:assert/strict";
import { once } from "node:events";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { after, afterEach, before, beforeEach, it, mock } from "node:test";
import { directory, down, json, listingUid, mockAppFolio } from "../test/appfolioMock";

const { default: app } = await import("../app");
const { BROWSING_GRACE_MS, getAvailabilitySnapshot, resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
before(() => once(server, "listening"));
after(() => server.close());
beforeEach(() => resetAvailabilityCacheForTests());
afterEach(() => { mock.restoreAll(); mock.timers.reset(); });

/** node:http, because global fetch is the mocked upstream. */
function get(path: string): Promise<{ status: number; headers: Record<string, unknown>; body: any }> {
  return new Promise((resolve, reject) => {
    request({ port: (server.address() as AddressInfo).port, path }, (res) => {
      let text = "";
      res.on("data", (chunk) => { text += chunk; });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: JSON.parse(text) }));
    }).on("error", reject).end();
  });
}
const later = (ms: number) => mock.timers.enable({ apis: ["Date"], now: Date.now() + ms });

it("serves a fresh list and lets browsers reuse it briefly", async () => {
  mockAppFolio();
  const res = await get("/api/availability");
  assert.equal(res.status, 200);
  assert.equal(res.headers["x-availability-freshness"], "fresh");
  assert.match(String(res.headers["cache-control"]), /max-age=30/);
  assert.equal(res.body.units.length, 2);
});

it("keeps the last good list for four hours while AppFolio is down, then says so", async () => {
  mockAppFolio();
  await getAvailabilitySnapshot();
  mock.restoreAll();
  mockAppFolio({ vacancy: down });
  later(BROWSING_GRACE_MS - 60_000);
  const grace = await get("/api/availability");
  assert.equal(grace.status, 200);
  assert.equal(grace.headers["x-availability-freshness"], "grace");
  mock.timers.reset();
  later(BROWSING_GRACE_MS + 60_000);
  const expired = await get("/api/availability");
  assert.equal(expired.status, 503);
  assert.equal(expired.headers["cache-control"], "no-store");
});

it("asks a visitor to try again instead of holding a slow first request", async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const { upstream } = mockAppFolio();
  const answer = upstream.vacancy;
  upstream.vacancy = async (url, init) => { await gate; return answer(url, init); };
  const waiting = await get("/api/availability");
  assert.equal(waiting.status, 503);
  assert.equal(waiting.headers["retry-after"], "5");
  assert.equal(waiting.body.pending, true);
  release();
  await getAvailabilitySnapshot();
  assert.equal((await get("/api/availability")).status, 200);
});

it("never asks AppFolio without credentials", async () => {
  const id = process.env.APPFOLIO_CLIENT_ID;
  delete process.env.APPFOLIO_CLIENT_ID;
  const { calls } = mockAppFolio();
  assert.equal((await get("/api/availability")).status, 503);
  assert.equal(calls.length, 0);
  process.env.APPFOLIO_CLIENT_ID = id;
});

it("keeps a home's photos when its listing page cannot be read, unless the listing changed", async () => {
  mockAppFolio();
  const photos = (await getAvailabilitySnapshot())!.units.map((u) => u.photos);
  mock.restoreAll();
  // The two homes swap listing links, and one more refresh loses both detail pages.
  const { upstream } = mockAppFolio({ detail: down });
  later(6 * 60_000);
  await get("/api/availability");
  await new Promise((done) => setTimeout(done, 50));
  assert.deepEqual((await getAvailabilitySnapshot())!.units.map((u) => u.photos), photos);
  upstream.directory = () => json({ results: [directory("101", { rentable_uid: listingUid(2) }), directory("102", { rentable_uid: listingUid(1) })] });
  mock.timers.reset();
  later(12 * 60_000);
  await get("/api/availability");
  await new Promise((done) => setTimeout(done, 50));
  assert.deepEqual((await getAvailabilitySnapshot())!.units.map((u) => u.photos), [[], []]);
});
