// The tour page in Chromium (KP-47), at phone and desktop width: step order, the only choice
// preselected, typed details kept, the booking wording, and the waiting text on the fee page
// giving way to a price. Run after a build. Needs Playwright, like check-browser.mjs.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { checkingProblems, keptProblems, preselectProblems, stepProblems, tourOrderProblems, waitingTextProblems } from "../lib/page-guards/browser.mjs";
import { BEING_CHECKED } from "../lib/tour-booking.mjs";
import { loadSelected, root } from "./lib-selected-property.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { throw new Error("check:browser needs Playwright. Install it, or set NODE_PATH to a folder that has it."); }

const PORT = 4570, SITE = `http://127.0.0.1:${PORT}`;
const { content, siteFacts } = await loadSelected();
const { paths, hasTourUnit } = siteFacts, [plan] = content.floorPlans;
const unit = (name) => ({ unit: name, bedrooms: plan.beds, bathrooms: plan.baths, sqft: plan.sqft, rent: 1500, availableOn: "2030-01-05", listingUrl: "https://apply.example.invalid/1" });
let units = [];
let refreshes = 0;
let days = [{ date: "2030/02/04", slots: [{ time: "2030/02/04 10:00", agentId: 7 }] }];
const list = () => ({ units, updatedAt: new Date().toISOString() });
const api = createServer((req, res) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(list())); }).listen(PORT + 1, "127.0.0.1");
const server = spawn(process.execPath, [resolve(root, "web/server/index.mjs")], { cwd: root, env: { ...process.env, CSP_ENFORCE: "1", PORT: String(PORT), VITE_API_URL: `http://127.0.0.1:${PORT + 1}` }, stdio: "ignore" });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const problems = [];

async function open(width, path, { book = { status: "booked" }, rented = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  page.on("pageerror", (error) => problems.push(error.message.slice(0, 300)));
  const sent = [];
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url()), headers = { "access-control-allow-origin": "*" };
    if (url.pathname === "/api/availability") return route.fulfill({ json: list(), headers });
    if (url.pathname === "/api/showings/slots") return route.fulfill({ json: { days }, headers });
    if (url.pathname === "/api/availability/refresh") { refreshes += 1; return route.fulfill({ status: 204, headers }); }
    if (url.pathname.startsWith("/api/apartments/")) return route.fulfill({ json: rented ? { state: "not-listed", anyOpen: true } : { state: "listed", unit: unit("101"), updatedAt: list().updatedAt }, headers });
    if (url.pathname === "/api/leads") return route.fulfill({ status: 201, json: {}, headers });
    sent.push(route.request().postDataJSON());
    const status = book.error ? 409 : book.status === "booked" ? 201 : 202;
    return route.fulfill({ status, json: book, headers });
  });
  await page.route(/googletagmanager\.com|google\.com\/maps/, (route) => route.fulfill({ body: "", contentType: "text/html" }));
  await page.goto(SITE + path, { waitUntil: "networkidle" });
  return { page, sent };
}

const DETAILS = { firstName: "Ada", lastName: "Tester", email: "ada@example.invalid", phone: "5550100100" };
const fill = async (page) => { for (const [name, value] of Object.entries(DETAILS)) await page.getByTestId(`input-${name}`).fill(value); };
const kept = async (page) => assert.deepEqual(await keptProblems(page, DETAILS), []);
async function pick(page, choice) {
  await page.selectOption("#tour-unit", choice);
  await page.selectOption("#tour-date", "2030/02/04");
  await page.selectOption("#tour-time", "2030/02/04 10:00");
}
const SUBMIT = '[data-testid="button-submit-lead"]';
const shot = async (page, name) => { if (process.env.SHOTS) await (await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })), await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true })); };

try {
  for (let i = 0; ; i++) {
    try { await fetch(SITE); break; } catch (error) { if (i > 80) throw error; await new Promise((done) => setTimeout(done, 50)); }
  }
  for (const width of [390, 1300]) {
    // Step order: apartment, then day, then time; booking only with a time.
    units = [unit("101"), unit("102")];
    let { page, sent } = await open(width, paths.scheduleTour);
    assert.deepEqual(await preselectProblems(page, ""), [], "with several choices none is preselected");
    assert.deepEqual(await stepProblems(page, []), []);
    assert.deepEqual(await tourOrderProblems(page), []);
    await fill(page);
    await page.selectOption("#tour-unit", "101");
    await page.locator("#tour-date:not([disabled])").waitFor();
    assert.deepEqual(await stepProblems(page, ["day"]), []);
    await page.selectOption("#tour-date", "2030/02/04");
    assert.deepEqual(await stepProblems(page, ["day", "time"]), []);
    await page.selectOption("#tour-time", "2030/02/04 10:00");
    assert.deepEqual(await stepProblems(page, ["day", "time", "book"]), []);
    await kept(page);
    await page.selectOption("#tour-unit", "102");
    await kept(page);
    assert.ok(await page.locator(SUBMIT).isDisabled(), "another apartment needs its own time");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `no sideways scroll at ${width}px`);
    await pick(page, "101");
    await shot(page, `tour-${width}`);
    await page.click(SUBMIT);
    await page.getByText("Your tour is booked for Monday, February 4 at 10:00 AM.").waitFor();
    assert.equal(sent.length, 1);
    await shot(page, `tour-booked-${width}`);
    await page.close();

    // A time taken meanwhile: details kept, and a new time is asked for.
    ({ page } = await open(width, paths.scheduleTour, { book: { error: "slot_taken" } }));
    await fill(page);
    await pick(page, "101");
    await page.click(SUBMIT);
    await page.getByText("Someone just booked that time. Please choose another one.").waitFor();
    await kept(page);
    assert.equal(await page.inputValue("#tour-time"), "");
    await page.close();

    // Unconfirmed: said to be checked, with no way offered to book again.
    ({ page } = await open(width, paths.scheduleTour, { book: { status: "checking" } }));
    await fill(page);
    await pick(page, "101");
    await page.click(SUBMIT);
    await page.getByText(BEING_CHECKED).waitFor();
    assert.deepEqual(await checkingProblems(page), []);
    await shot(page, `tour-checking-${width}`);
    await page.close();

    ({ page } = await open(width, paths.scheduleTour, { book: { status: "preview" } }));
    await fill(page);
    await pick(page, "101");
    await page.click(SUBMIT);
    await page.getByText("This is a test site. No tour was booked.").waitFor();
    await page.close();

    // A rented apartment is dropped when it is chosen, and the typed details stay.
    ({ page } = await open(width, paths.scheduleTour, { rented: true }));
    await fill(page);
    await page.selectOption("#tour-unit", "101");
    await page.getByText("Apartment 101 is no longer listed. Please choose another one.").waitFor();
    assert.equal(await page.inputValue("#tour-unit"), "");
    await kept(page);
    await page.close();

    // The only choice is preselected: the tour unit when nothing is listed, otherwise the one apartment.
    units = hasTourUnit ? [] : [unit("101")];
    ({ page } = await open(width, paths.scheduleTour));
    await page.locator("#tour-date:not([disabled])").waitFor();
    assert.deepEqual(await preselectProblems(page, hasTourUnit ? "TOUR" : "101"), []);
    await page.close();

    // The fee page: the waiting text shows only while there is no price.
    for (const [listed, priced] of [[[], false], [[unit("101")], true]]) {
      units = listed;
      await new Promise((done) => setTimeout(done, 10_500)); // the server keeps a list for ten seconds
      ({ page } = await open(width, paths.fees));
      const row = await page.locator("main section").first().locator("li").first().textContent();
      assert.deepEqual(waitingTextProblems(row, priced), [], `waiting text with ${listed.length} listed: ${row}`);
      assert.ok(waitingTextProblems(row, !priced).length, "the waiting text check misses the wrong state");
      if (priced) await shot(page, `fees-${width}`);
      await page.close();
    }
  }
  // Fourteen days with 84 times on a phone: every day and time can be chosen and the page does not stretch.
  units = [unit("101"), unit("102")];
  days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.UTC(2030, 1, 4 + i)).toISOString().slice(0, 10).replaceAll("-", "/");
    return { date, slots: [10, 11, 12, 13, 14, 15].map((hour) => ({ time: `${date} ${hour}:00`, agentId: 7 })) };
  });
  {
    const before = refreshes;
    const { page, sent } = await open(390, paths.scheduleTour);
    assert.ok(refreshes > before, "a page view asks for a due refresh");
    await fill(page);
    await page.selectOption("#tour-unit", "101");
    await page.locator("#tour-date:not([disabled])").waitFor();
    assert.equal(await page.locator("#tour-date option[value^='2030']").count(), 14);
    await page.selectOption("#tour-date", days[13].date);
    assert.equal(await page.locator("#tour-time option[value^='2030']").count(), 6);
    await page.selectOption("#tour-time", days[13].slots[5].time);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, "no sideways scroll with 84 times");
    await shot(page, "tour-84-times");
    await page.click(SUBMIT);
    await page.getByText("Your tour is booked for Sunday, February 17 at 3:00 PM.").waitFor();
    assert.equal(sent.length, 1);
    await page.close();
  }

  // Failing cases: break the finished page and see that each check notices.
  units = [unit("101"), unit("102")];
  const { page } = await open(390, paths.scheduleTour);
  await fill(page);
  await page.getByTestId("input-firstName").fill("Changed");
  assert.deepEqual(await keptProblems(page, DETAILS), ["firstName was not kept"]);
  assert.ok((await preselectProblems(page, "101")).length, "the preselect check misses an empty choice");
  await page.evaluate(() => { document.querySelector("#tour-date").disabled = false; });
  assert.deepEqual(await stepProblems(page, []), ["day should be disabled"]);
  await page.evaluate(() => { const name = document.querySelector('[data-testid="input-firstName"]'); document.querySelector("form").prepend(name); });
  assert.ok((await tourOrderProblems(page)).length, "the order check misses details before the apartment");
  await page.evaluate(() => { const button = document.createElement("button"); button.textContent = "Book Another Tour"; document.body.append(button, "Your tour is booked"); });
  assert.equal((await checkingProblems(page)).length, 2, "the wording check misses a second booking offer");
  await page.close();

  assert.deepEqual(problems, [], "browser errors");
  process.stdout.write(`tour page browser checks passed at 390 and 1300 px (${hasTourUnit ? "with" : "without"} a tour unit)\n`);
} finally {
  await browser.close();
  server.kill("SIGTERM");
  api.close();
}
