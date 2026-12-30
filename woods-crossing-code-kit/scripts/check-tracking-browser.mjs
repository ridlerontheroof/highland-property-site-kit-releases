// Walks through the tracking contract's acceptance list (section 9) on the finished build, in Chromium,
// at the property's own address and with the security policy enforced. Optional, like check-browser.mjs.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { loadSelected, root } from "./lib-selected-property.mjs";

let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); } catch { throw new Error("check:browser needs Playwright. Install it, or set NODE_PATH to a folder that has it."); }

const PORT = 4570, LOCAL = `http://127.0.0.1:${PORT}`;
const { config, siteFacts } = await loadSelected();
const { paths } = siteFacts, ORIGIN = config.identity.canonicalOrigin, OWN = config.appfolio.leadSourceDefault;
const GOOGLE = ["www.googletagmanager.com", "www.google-analytics.com", "region1.google-analytics.com", "analytics.google.com", "region1.analytics.google.com", "stats.g.doubleclick.net", "ad.doubleclick.net", "googleads.g.doubleclick.net", "www.googleadservices.com", "www.google.com"];
const LISTING = `https://${config.appfolio.database}.appfolio.com/listings/detail/1`;
const units = [{ unit: "12-B", bedrooms: 1, bathrooms: 1, sqft: 700, rent: 1500, availableOn: null, photoUrl: null, listingUrl: LISTING, videoUrl: null, photos: [], details: [], marketingTitle: null, description: null }];
const updatedAt = new Date().toISOString();
const API = { "/api/availability": { units, updatedAt }, "/api/availability/refresh": {}, "/api/apartments/12-B": { state: "listed", unit: units[0], updatedAt }, "/api/showings/slots": { days: [] } };

const server = spawn(process.execPath, [resolve(root, "web/server/index.mjs")], { cwd: root, env: { ...process.env, CSP_ENFORCE: "1", PORT: String(PORT), VITE_API_URL: "http://127.0.0.1:9" }, stdio: "ignore" });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const problems = [];

/** A new visitor. Only this computer answers: the site's address, its API and Google are all stand-ins. */
async function visit({ gpc = false, leads = 200 } = {}) {
  const context = await browser.newContext(gpc ? { extraHTTPHeaders: { "sec-gpc": "1" } } : {});
  if (gpc) await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }));
  await context.addInitScript(() => document.addEventListener("securitypolicyviolation", (event) => console.error(`security policy: ${event.violatedDirective} blocked ${event.blockedURI}`)));
  const state = { leads, sent: [], google: new Set() };
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (API[url.pathname]) return route.fulfill({ json: API[url.pathname], headers: { "access-control-allow-origin": "*" } });
    if (url.pathname === "/api/leads") {
      if (route.request().method() === "POST") state.sent.push(route.request().postDataJSON());
      return state.leads ? route.fulfill({ status: state.leads, json: {} }) : route.abort();
    }
    if (url.origin === ORIGIN) return route.fulfill({ response: await route.fetch({ url: LOCAL + url.pathname + url.search, maxRedirects: 0 }) });
    if (url.pathname === "/gtm.js") return route.fulfill({ contentType: "text/javascript", body: `for (const host of ${JSON.stringify(GOOGLE)}) fetch("https://" + host + "/collect", { mode: "no-cors", method: "POST" }).catch(() => {});` });
    if (url.pathname === "/collect") state.google.add(url.hostname);
    return route.fulfill({ body: "", contentType: "text/html" });
  });
  const page = await context.newPage();
  page.on("console", (message) => { if (message.type() === "error" && /security policy|hydrat/i.test(message.text())) problems.push(message.text().slice(0, 300)); });
  page.on("pageerror", (error) => problems.push(error.message.slice(0, 300)));
  const events = () => page.evaluate(() => window.dataLayer.filter(({ event }) => event !== "gtm.js"));
  const named = async (name) => (await events()).filter(({ event }) => event === name);
  const stored = () => page.evaluate(() => ({ ...sessionStorage }));
  return { ...state, state, context, page, events, named, stored, open: (path) => page.goto(ORIGIN + path, { waitUntil: "networkidle" }) };
}
/** Clicks without leaving: the link opens in a new tab, which is closed. */
async function click({ context, page }, locator) {
  const opened = context.waitForEvent("page", { timeout: 2000 }).catch(() => null);
  await locator.click();
  await (await opened)?.close();
  return new URL(await locator.evaluate((link) => link.href));
}
const footerPhone = (page) => page.locator('footer a[href^="tel:"]');
async function fillLead(page) {
  for (const [name, value] of [["firstName", "Adalovelace"], ["lastName", "Privatename"], ["email", "ada@example.invalid"], ["phone", "8015550199"]]) await page.getByTestId(`input-${name}`).fill(value);
  await page.getByTestId("input-message").fill("Secretmessage");
}

try {
  for (let i = 0; ; i++) {
    try { await fetch(LOCAL); break; } catch (error) { if (i > 80) throw error; await new Promise((done) => setTimeout(done, 50)); }
  }

  // An ad visit, from landing to a sent form.
  const query = `?source=GoogleAds_Test_20301231&utm_source=google&utm_medium=cpc&gclid=${"g".repeat(150)}`;
  const ad = await visit();
  await ad.open(`/${query}`);
  const [first] = await ad.named("page_view");
  assert.equal((await ad.named("page_view")).length, 1, "one page view on landing");
  assert.ok(first.page_location.includes("g".repeat(150)), "the ad click ID is whole");
  assert.ok(!("referring_page" in first));
  assert.deepEqual([...ad.state.google].sort(), [...GOOGLE].sort(), "the security policy lets every Google host through");
  for (const path of [paths.floorPlans, paths.fees, paths.contact]) await ad.page.evaluate((to) => document.querySelector(`header a[href="${to}"], footer a[href="${to}"]`).click(), path).then(() => ad.page.waitForURL(ORIGIN + path));
  await ad.page.waitForTimeout(200);
  const views = await ad.named("page_view");
  assert.deepEqual(views.map((view) => view.page_path), ["/", paths.floorPlans, paths.fees, paths.contact]);
  assert.deepEqual(views.map((view) => view.referring_page), [undefined, "/", paths.floorPlans, paths.fees]);
  assert.equal(new Set(views.map((view) => view.page_title)).size, 4, "each page view has its own page's title");
  assert.equal(views.at(-1).page_title, await ad.page.title());
  const source = "Website (GoogleAds_Test_20301231)";
  assert.deepEqual(await ad.stored(), { attr_visit_source: source, attr_utm_params: '{"utm_source":"google","utm_medium":"cpc"}' });

  await ad.page.getByTestId("button-submit-lead").click();
  assert.deepEqual((await ad.named("form_error")).map((event) => event.error_stage), ["validation"]);
  await fillLead(ad.page);
  for (const [status, stage] of [[0, "network"], [500, "server"]]) {
    ad.state.leads = status;
    await ad.page.getByTestId("button-submit-lead").click();
    await ad.page.waitForFunction((wanted) => window.dataLayer.at(-1).error_stage === wanted, stage);
  }
  assert.equal((await ad.named("generate_lead")).length, 0, "no lead before the server confirms");
  ad.state.leads = 200;
  await ad.page.getByTestId("button-submit-lead").click();
  await ad.page.getByRole("status").getByText("Thank You").waitFor();
  assert.deepEqual((await ad.named("generate_lead")).map((event) => event.form_type), ["contact"]);
  assert.equal(ad.state.sent.at(-1).source, source);

  await footerPhone(ad.page).evaluate((link) => link.addEventListener("click", (event) => event.preventDefault()));
  await footerPhone(ad.page).click();
  const [call] = await ad.named("phone_click");
  assert.equal(call.cta_location, "footer");
  assert.match(call.phone_number, /^\+1\d{10}$/);

  await ad.open(paths.availableUnits);
  const apply = await click(ad, ad.page.getByTestId("link-apply-12-B"));
  assert.equal(apply.searchParams.get("source"), source);
  assert.ok(!apply.searchParams.has("gclid"));
  const [left] = await ad.named("outbound_click");
  assert.deepEqual([left.link_type, left.link_url, left.cta_location], ["apply", LISTING, "unit_list"]);
  await ad.page.getByRole("link", { name: "Apartment 12-B" }).click();
  await ad.page.waitForURL(`**${paths.availableUnits}/12-B`);
  await ad.page.waitForFunction(() => window.dataLayer?.some(({ event }) => event === "page_view"));
  const [home] = await ad.named("page_view");
  assert.deepEqual([home.page_path, home.referring_page], [`${paths.availableUnits}/apartment`, paths.availableUnits]);
  assert.doesNotMatch(JSON.stringify(await ad.events()), /12-B|Adalovelace|Privatename|Secretmessage|ada@|5550199/);
  await ad.context.close();

  // With Global Privacy Control on, the source still reaches AppFolio links and forms, at once.
  for (const [address, label] of [["?source=GoogleAds_Test_20301231", source], ["", OWN]]) {
    const quiet = await visit({ gpc: true });
    await quiet.page.goto(`${ORIGIN}${paths.availableUnits}${address}`, { waitUntil: "commit" });
    await quiet.page.waitForFunction(() => sessionStorage.getItem("attr_visit_source"), null, { timeout: 1000 });
    assert.equal((await quiet.stored()).attr_visit_source, label);
    assert.equal((await click(quiet, quiet.page.getByTestId("link-apply-12-B"))).searchParams.get("source"), label);
    await quiet.open(paths.contact);
    await fillLead(quiet.page);
    await quiet.page.getByTestId("button-submit-lead").click();
    await quiet.page.getByRole("status").getByText("Thank You").waitFor();
    assert.equal(quiet.state.sent.at(-1).source, label);
    await quiet.context.close();
  }

  // Before or without scripts, a leasing link already names this site.
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.route("**/*", (route) => (route.request().url().startsWith(LOCAL) ? route.continue() : route.abort()));
  await plain.goto(LOCAL + paths.availableUnits);
  for (const link of await plain.locator('a[href*=".appfolio.com/"]').all()) {
    const url = new URL(await link.getAttribute("href"));
    if (!url.pathname.startsWith("/connect")) assert.equal(url.searchParams.get("source"), OWN);
  }
  await plain.close();

  assert.deepEqual([...new Set(problems)], [], "browser errors");
  process.stdout.write(`tracking contract walkthrough passed for ${config.property.slug}\n`);
} finally {
  await browser.close();
  server.kill("SIGTERM");
}
