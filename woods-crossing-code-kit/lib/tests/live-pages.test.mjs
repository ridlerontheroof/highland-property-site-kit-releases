import assert from "node:assert/strict";
import { test } from "node:test";
import { fillPage, livePagePaths, refillPage } from "../live-pages.mjs";
import { createInventorySource, resolveApiOrigin } from "../../web/server/live-pages.mjs";

const updatedAt = "2030-01-02T03:04:05.000Z";
const reply = (units) => ({ ok: true, json: async () => ({ units, updatedAt }) });

test("a page keeps its frame when the live list goes in, and data cannot end the script", () => {
  const built = fillPage('<head></head><body><div id="root"></div><div class="noise-overlay"></div></body>', "<main><div>Loading $&</div></main>");
  const live = { units: [{ unit: "1", description: "</script><b>" }], updatedAt };
  const page = refillPage(built, "<main><div>From $1</div></main>", live);
  assert.ok(built.includes("Loading $&") && !page.includes("Loading"));
  assert.ok(page.startsWith('<head></head><body><div id="root"><main><div>From $1</div></main></div>') && page.endsWith('<div class="noise-overlay"></div></body>'));
  const data = page.match(/id="live-apartments">(.*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(data), live);
  assert.throws(() => refillPage("<div id=\"root\"></div>", "", null), /no marked root/);
});

test("the list pages, the fees page and every floor plan are live", () => {
  const routes = [{ key: "home", path: "/", kind: "page" }, { key: "fees", path: "/fees", kind: "page" }, { key: "floorPlans", path: "/floorplans", kind: "page" }, { path: "/floorplans/a", kind: "floor-plan" }, { path: "/blog/a", kind: "blog" }];
  assert.deepEqual(livePagePaths(routes), ["/fees", "/floorplans", "/floorplans/a"]);
});

test("visitors share one request, and a rented apartment leaves within seconds", async () => {
  let units = [{ unit: "1" }], calls = 0, time = 0;
  const read = createInventorySource({ apiOrigin: "https://x.invalid", now: () => time, fetchImpl: async () => { calls += 1; return reply(units); } });
  const lists = await Promise.all([read(), read(), read()]);
  assert.equal(calls, 1);
  assert.equal(lists[2].units.length, 1);
  units = [];
  time = 10_000;
  assert.deepEqual((await read()).units, []);
});

test("an outage never brings back the last list", async () => {
  let up = true, time = 0, calls = 0;
  const read = createInventorySource({ apiOrigin: "https://x.invalid", now: () => time, fetchImpl: async () => { calls += 1; if (!up) throw new Error("down"); return reply([{ unit: "1" }]); } });
  await read();
  up = false;
  time = 10_000;
  assert.equal(await read(), null);
  assert.equal(await read(), null);
  assert.equal(calls, 2);
});

test("the API address can be full or behind the same site", () => {
  const saved = process.env.VITE_API_URL;
  delete process.env.VITE_API_URL;
  try {
    assert.equal(resolveApiOrigin({ origin: "https://a.invalid", apiOrigin: "/" }), "https://a.invalid/");
    assert.equal(resolveApiOrigin({ origin: "https://a.invalid", apiOrigin: "https://api.invalid" }), "https://api.invalid/");
  } finally {
    if (saved !== undefined) process.env.VITE_API_URL = saved;
  }
});
