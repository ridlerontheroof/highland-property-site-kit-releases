// Opens the finished build in Chromium and checks what only a browser can show. Optional:
// it needs Playwright (`npm install -g playwright`), so it is not part of the release checks.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { addMenuItems, footnoteCovered, heroLinkOnTop, menuProblems, sidewaysScroll, tallButtons } from "../lib/page-guards/browser.mjs";
import { loadSelected, root } from "./lib-selected-property.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { throw new Error("check:browser needs Playwright. Install it, or set NODE_PATH to a folder that has it."); }

const PORT = 4560, SITE = `http://127.0.0.1:${PORT}`;
const { config, siteFacts } = await loadSelected();
const { routes, paths, residents, reviews } = siteFacts;
// Pages call the API at the address the build was given (VITE_API_URL). Answer those calls here.
const units = [{ unit: "101", bedrooms: 1, bathrooms: 1, sqft: 700, rent: 1500, availableOn: "2030-01-05", photoUrl: null, listingUrl: null, videoUrl: null, photos: [], details: [], marketingTitle: null, description: null },
  { unit: "102", bedrooms: null, bathrooms: null, sqft: null, rent: null, availableOn: null }];
const answers = { "/api/availability": { units, updatedAt: new Date().toISOString() }, "/api/availability/refresh": {}, "/api/reviews/config": { enabled: false, mapsKey: null }, "/api/showings/slots": { days: [] } };
const api = createServer((_req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(answers["/api/availability"])); }).listen(PORT + 1, "127.0.0.1");
const serve = (port, apiPort) => spawn(process.execPath, [resolve(root, "web/server/index.mjs")], { cwd: root, env: { ...process.env, CSP_ENFORCE: "1", PORT: String(port), VITE_API_URL: `http://127.0.0.1:${apiPort}` }, stdio: "ignore" });
// The second server cannot reach the availability API; the visitor's browser can.
const server = serve(PORT, PORT + 1), cutOff = serve(PORT + 2, PORT + 3), CUT_OFF = `http://127.0.0.1:${PORT + 2}`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const problems = [];

async function open(width, options = {}) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, ...options });
  page.on("console", (message) => { if (message.type() === "error") problems.push(`${page.url()} at ${width}px: ${message.text().slice(0, 300)}`); });
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (event) => console.error(`security policy: ${event.violatedDirective} blocked ${event.blockedURI}`)));
  page.on("pageerror", (error) => problems.push(`${page.url()} at ${width}px: ${error.message.slice(0, 300)}`));
  await page.route("**/api/**", (route) => {
    const body = answers[new URL(route.request().url()).pathname];
    return body ? route.fulfill({ json: body, headers: { "access-control-allow-origin": "*" } }) : route.fulfill({ status: 503, json: {} });
  });
  await page.route(/googletagmanager\.com|google\.com\/maps/, (route) => route.fulfill({ body: "", contentType: "text/html" }));
  return page;
}

try {
  for (let i = 0; ; i++) {
    try { await Promise.all([fetch(SITE), fetch(CUT_OFF)]); break; } catch (error) { if (i > 80) throw error; await new Promise((done) => setTimeout(done, 50)); }
  }

  for (const options of [{}, { reducedMotion: "reduce" }]) {
    const page = await open(1280, options);
    for (const { path } of routes) {
      await page.goto(SITE + path, { waitUntil: "networkidle" });
      assert.equal(await page.locator("h1").count(), 1, `${path} after the page starts`);
    }
    await page.close();
  }

  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(SITE + paths.availableUnits);
  assert.ok(await plain.getByTestId("unit-row-101").isVisible() && await plain.getByTestId("list-updated").isVisible(), "apartments must show with JavaScript off");
  await plain.close();
  const list = await open(1280);
  let asked = 0;
  list.on("request", (request) => { if (request.url().endsWith("/api/availability")) asked += 1; });
  await list.goto(SITE + paths.availableUnits, { waitUntil: "networkidle" });
  assert.ok(await list.getByTestId("unit-row-102").isVisible(), "an apartment without a size or rent must still show");
  assert.equal(asked, 0, "the browser must start from the list that came with the page");
  await list.goto(CUT_OFF + paths.availableUnits);
  await list.getByTestId("unit-row-101").waitFor();
  await list.close();

  for (const width of [1280, 1440]) {
    const page = await open(width);
    await page.goto(SITE);
    const bar = await page.evaluate(() => {
      const links = [...document.querySelectorAll('header nav[aria-label="Main"] > a')].map((link) => ({ text: link.textContent, ...link.getBoundingClientRect().toJSON() }));
      return { links, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    assert.ok(bar.links.every(({ height }) => height > 0), `the nav bar is hidden at ${width}px`);
    assert.equal(bar.overflow, 0, `the page scrolls sideways at ${width}px`);
    const middles = bar.links.map(({ top, height }) => top + height / 2);
    assert.ok(Math.max(...middles) - Math.min(...middles) < 2 && bar.links.every(({ height }) => height < 48), `the nav bar wraps at ${width}px`);
    if (residents) assert.ok(bar.links.at(-2).text.includes(residents.navLabel), "the resident portal is not the last link in the nav bar");
    await page.close();
  }

  // Rents and counts change, so the home page shows neither and does not ask for them (owner decision, 2026-12-27).
  const home = await open(1280);
  let homeAsked = 0;
  home.on("request", (request) => { if (request.method() === "GET" && new URL(request.url()).pathname === "/api/availability") homeAsked += 1; });
  await home.goto(SITE, { waitUntil: "networkidle" });
  assert.equal(homeAsked, 0, "the home page must not load the apartment list");
  assert.ok(!/\$\s?\d[\d,]*\s*(?:\/|per|a) ?mo|\d+ (?:apartments?|homes?) (?:available|open)/i.test(await home.locator("main").innerText()), "the home page shows a rent or a count");
  await home.close();

  const phone = await open(390);
  await phone.goto(SITE, { waitUntil: "networkidle" });
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, "the page scrolls sideways on a phone");
  await phone.getByTestId("button-menu").click();
  const menu = phone.locator('nav[aria-label="Menu"]');
  if (residents) {
    const portal = menu.getByRole("link", { name: residents.navLabel });
    assert.ok(await portal.isVisible());
    assert.equal(await portal.getAttribute("href"), residents.portalUrl);
  }
  await phone.keyboard.press("Escape");
  assert.equal(await menu.isVisible(), false, "Escape does not close the menu");
  await phone.close();

  // Layout on a phone and a desktop (KP-53): no sideways scroll, no oversized button, the footnote in clear view.
  for (const width of [390, 1300]) {
    const page = await open(width);
    for (const { path } of routes) {
      await page.goto(SITE + path, { waitUntil: "networkidle" });
      assert.equal(await sidewaysScroll(page), 0, `${path} scrolls sideways at ${width}px`);
      if (width === 390) assert.deepEqual(await tallButtons(page), [], `${path} has a button over 72px tall on a phone`);
      if (await page.getByTestId("price-footnote").count()) assert.ok(!(await footnoteCovered(page)), `${path}: the price footnote is covered at ${width}px`);
    }
    await page.close();
  }
  // Failing cases: each check has to notice what it is there for.
  const broken = await open(390);
  await broken.goto(SITE + paths.availableUnits, { waitUntil: "networkidle" });
  await broken.evaluate(() => { const wide = document.createElement("div"); wide.style.cssText = "width:900px;height:1px"; document.body.append(wide); });
  assert.ok((await sidewaysScroll(broken)) > 0, "the sideways scroll check misses a wide element");
  await broken.evaluate(() => { const button = document.createElement("button"); button.textContent = "Too tall"; button.style.height = "90px"; document.body.append(button); });
  assert.deepEqual(await tallButtons(broken), ["Too tall"], "the button height check misses a tall button");
  await broken.evaluate(() => { const cover = document.createElement("div"); cover.style.cssText = "position:fixed;inset:0;z-index:999;background:red"; document.body.append(cover); });
  assert.ok(await footnoteCovered(broken), "the footnote check misses a covered footnote");
  await broken.close();

  // The full menu still fits on one line with one more item in it.
  const wider = await open(1300);
  await wider.goto(SITE);
  await addMenuItems(wider, ["Specials"]);
  assert.deepEqual(await menuProblems(wider), [], "the menu does not fit after an added item");
  await addMenuItems(wider, Array(8).fill("Another long menu item"));
  assert.ok((await menuProblems(wider)).length, "the menu check misses a menu that no longer fits");
  await wider.close();

  // The scroll curtain: the hero comes above the content only for something focused by keyboard (KP-53).
  const curtain = await open(1300);
  await curtain.goto(SITE, { waitUntil: "networkidle" });
  await curtain.evaluate(() => document.querySelector("main section").classList.add("curtain"));
  const covered = async () => { await curtain.evaluate(() => scrollTo({ top: innerHeight * 0.9, behavior: "instant" })); return !(await heroLinkOnTop(curtain)); };
  assert.ok(await covered(), "without focus the content slides over the hero");
  await curtain.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await curtain.keyboard.press("Tab");
  for (let tabs = 0; tabs < 40 && !(await curtain.evaluate(() => document.activeElement?.dataset.testid === "link-view-availability")); tabs += 1) await curtain.keyboard.press("Tab");
  assert.ok(!(await covered()), "a link focused by keyboard stays hidden behind the content");
  await curtain.evaluate(() => { const style = document.createElement("style"); style.textContent = ".curtain:has(:focus-visible){z-index:auto!important}"; document.head.append(style); });
  assert.ok(await covered(), "the curtain check misses a hero that stays covered");
  await curtain.close();

  const page = await open(1280);
  await page.goto(SITE + paths.privacy, { waitUntil: "networkidle" });
  await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
  await page.waitForTimeout(200);
  await page.locator(`header a[href="${paths.contact}"]`).first().click();
  await page.waitForURL(SITE + paths.contact);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => scrollY), 0, "a link must open the new page at the top");
  await page.getByTestId("button-submit-lead").click();
  assert.ok(await page.locator("form [aria-invalid=true]").count() > 0, "the contact form does not work after the page starts");
  await page.goBack();
  await page.waitForTimeout(500);
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - 900) < 5, "Back must return to the same place");
  if (reviews) {
    await page.goto(SITE + paths.reviews, { waitUntil: "networkidle" });
    await page.locator('[data-reviews-state="failed"]').waitFor();
  }
  await page.close();

  assert.deepEqual([...new Set(problems)], [], "browser errors");
  process.stdout.write(`browser checks passed: ${routes.length} pages for ${config.property.slug}\n`);
} finally {
  await browser.close();
  server.kill("SIGTERM");
  cutOff.kill("SIGTERM");
  api.close();
}
