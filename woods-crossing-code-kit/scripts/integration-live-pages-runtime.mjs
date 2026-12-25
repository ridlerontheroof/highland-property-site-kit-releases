// Runs the shipped static server against the selected build and a stand-in
// availability API, and reads the pages the way a crawler without JavaScript does.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { JSDOM } from "jsdom";
import { LIVE_DATA_ID, livePagePaths } from "../lib/live-pages.mjs";
import { loadSelected, root } from "./lib-selected-property.mjs";

const { content, siteFacts } = await loadSelected();
const { paths, routes } = siteFacts, [plan] = content.floorPlans, planPath = `${paths.floorPlans}/${plan.slug}`;
const updatedAt = "2030-01-02T03:04:05.000Z";
const units = [
  { unit: "ACCEPTANCE-7F91", bedrooms: plan.beds, bathrooms: plan.baths, sqft: plan.sqft, rent: 2345, availableOn: "2035-04-05", listingUrl: "https://apply.example.invalid/7F91", description: "</script><script>alert(1)</script> $& $1" },
  // AppFolio can leave everything but the name empty.
  { unit: "ACCEPTANCE-BARE", bedrooms: null, bathrooms: null, sqft: null, rent: null, availableOn: null },
];
let payload;
const api = createServer((req, res) => {
  if (req.url !== "/api/availability" || !payload) { res.statusCode = 503; return res.end(); }
  res.setHeader("content-type", "application/json");
  return res.end(JSON.stringify(payload));
});
await new Promise((done) => api.listen(4543, "127.0.0.1", done));

const FOOTNOTE = '[data-testid="price-footnote"]';
/** A page that shows the price has its asterisk and one footnote, dated by the list. */
function assertPriced({ main, text }, path) {
  assert.ok(text.includes("$2,345*"), `${path} marks the price`);
  assert.deepEqual([...main.querySelectorAll(FOOTNOTE)].map((note) => note.textContent), ["*Prices checked on January 1, 2030"], path);
}

/** Each state gets its own server, because a server keeps a list for a few seconds. */
async function withSite(state, check) {
  payload = state;
  const site = spawn(process.execPath, [resolve(root, "web/server/index.mjs")], { cwd: root, env: { ...process.env, NODE_ENV: "production", PORT: "4542", VITE_API_URL: "http://127.0.0.1:4543" }, stdio: "ignore" });
  const stopped = new Promise((done) => site.once("exit", done));
  const get = async (path, options = {}) => {
    for (let i = 0; i < 80; i++) {
      try { return await fetch(`http://127.0.0.1:4542${path}`, { redirect: "manual", ...options }); } catch { await new Promise((done) => setTimeout(done, 50)); }
    }
    throw new Error(`static server timeout: ${path}`);
  };
  try { await check(get); } finally { site.kill("SIGTERM"); await stopped; }
}

/** The page as text, with every script removed. */
async function open(get, path) {
  const response = await get(path), html = await response.text(), { document } = new JSDOM(html).window;
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get("cache-control"), "no-store", path);
  assert.match(response.headers.get("vary"), /\bAccept\b(?!-)/);
  assert.equal(document.querySelectorAll("h1").length, 1, path);
  const live = JSON.parse(document.getElementById(LIVE_DATA_ID).textContent);
  document.querySelectorAll("script").forEach((script) => script.remove());
  return { response, live, main: document.querySelector("main"), text: document.querySelector("main").textContent.replace(/\s+/g, " ") };
}

try {
  const live = livePagePaths(routes);
  assert.ok([paths.availableUnits, paths.floorPlans, paths.fees, planPath].every((path) => live.includes(path)));

  await withSite({ units, updatedAt }, async (get) => {
    for (const path of live) {
      const page = await open(get, path);
      assert.equal(page.response.headers.get("x-inventory-updated-at"), updatedAt, path);
      assert.equal(page.response.headers.get("x-inventory-apartments-omitted"), null, path);
      assert.deepEqual(page.live, { units, updatedAt }, path);
      assert.equal(page.main.querySelector('[data-testid="list-updated"] time')?.getAttribute("datetime"), updatedAt, path);
      assert.ok(!page.text.includes("Loading live availability"), path);
    }
    const list = await open(get, paths.availableUnits), row = list.main.querySelector('[data-testid="unit-row-ACCEPTANCE-7F91"]');
    for (const fact of ["ACCEPTANCE-7F91", `${plan.beds} bed`, `${plan.baths} bath`, `${plan.sqft.toLocaleString("en-US")} sq ft`, "$2,345", "April 5, 2035", plan.name]) assert.ok(row.textContent.includes(fact), fact);
    assertPriced(list, paths.availableUnits);
    assert.equal(row.querySelector("time").getAttribute("datetime"), "2035-04-05");
    assert.equal(row.querySelector('[data-testid="link-apply-ACCEPTANCE-7F91"]').getAttribute("href"), units[0].listingUrl);
    assert.match(list.main.querySelector('[data-testid="unit-row-ACCEPTANCE-BARE"]').textContent, /Ask us for the rent/);
    for (const path of [paths.floorPlans, planPath]) {
      const page = await open(get, path), { text } = page;
      assertPriced(page, path);
      assert.ok(text.includes("ACCEPTANCE-7F91") && text.includes("$2,345") && !text.includes("ACCEPTANCE-BARE"), path);
    }
    const fees = await open(get, paths.fees);
    assert.match(fees.text, /From \$2,345\* per month/);
    assertPriced(fees, paths.fees);

    const head = await get(paths.availableUnits, { method: "HEAD" });
    assert.equal(head.headers.get("x-inventory-updated-at"), updatedAt);
    const markdown = await get(paths.availableUnits, { headers: { accept: "text/markdown" } });
    assert.equal(markdown.headers.get("content-type"), "text/markdown; charset=utf-8");
    const other = await get(paths.contact);
    assert.equal(other.headers.get("x-inventory-updated-at"), null);
    assert.notEqual(other.headers.get("cache-control"), "no-store");
  });

  await withSite({ units: [], updatedAt }, async (get) => {
    const page = await open(get, paths.availableUnits);
    assert.match(page.text, /No apartments are listed right now/);
    // Apply and the waitlist stay on the page when nothing is listed.
    if (siteFacts.applyUrl) assert.equal(page.main.querySelector('[data-testid="link-apply-property"]').getAttribute("href"), siteFacts.applyUrl);
    assert.equal(page.main.querySelector('[data-testid="link-join-waitlist"], [data-testid="link-apply-waitlist"]').getAttribute("href"), paths.contact);
    if (siteFacts.screeningNotice) assert.ok(page.text.includes(siteFacts.screeningNotice.body));
    assert.equal(page.response.headers.get("x-inventory-updated-at"), updatedAt);
  });

  await withSite(null, async (get) => {
    for (const path of live) {
      const page = await open(get, path);
      assert.equal(page.response.headers.get("x-inventory-apartments-omitted"), "true", path);
      assert.equal(page.response.headers.get("x-inventory-updated-at"), null, path);
      assert.equal(page.live, null);
      assert.ok(!/No (?:apartments|homes)[^.]* listed right now|Loading live availability/.test(page.text), `${path} must not claim that nothing is available`);
    }
    assert.match((await open(get, paths.availableUnits)).text, /does not mean that no apartments are available/);
  });
  process.stdout.write(`live page acceptance passed: ${live.length} pages without JavaScript, with a list, an empty list and no answer\n`);
} finally {
  api.close();
}
