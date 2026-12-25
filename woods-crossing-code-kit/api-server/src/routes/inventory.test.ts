import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { directory, html, json, mockAppFolio } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";

process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
const { default: app } = await import("../app");
const { getAvailabilitySnapshot, resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());
beforeEach(async () => { await testDatabase(); resetAvailabilityCacheForTests(); });
afterEach(() => { mock.restoreAll(); delete process.env.REPLIT_DEPLOYMENT; process.env.NODE_ENV = "test"; });

const empty = () => mockAppFolio({ vacancy: () => json({ results: [] }), listings: () => html("") , directory: () => json({ results: [directory("101", { posted_to_website: "No" })] }) });

it("interim prices are retired for good by the first real listing", async () => {
  empty();
  assert.equal((await call("/api/availability")).body.interimRetired, false);
  mock.restoreAll();
  resetAvailabilityCacheForTests();
  mockAppFolio();
  await call("/api/availability");
  await new Promise((resolve) => setTimeout(resolve, 50));
  mock.restoreAll();
  resetAvailabilityCacheForTests();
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
