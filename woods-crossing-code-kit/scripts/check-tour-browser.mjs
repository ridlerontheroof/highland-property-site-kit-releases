// The tour page in Chromium (KP-47), at phone and desktop width: step order, the only choice
// preselected, typed details kept, the booking wording, and the waiting text on the fee page
// giving way to a price. Run after a build. Needs Playwright, like check-browser.mjs.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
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
    if (url.pathname === "/api/showings/slots") return route.fulfill({ json: { days: [{ date: "2030/02/04", slots: [{ time: "2030/02/04 10:00", agentId: 7 }] }] }, headers });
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
const kept = async (page) => { for (const [name, value] of Object.entries(DETAILS)) assert.equal(await page.getByTestId(`input-${name}`).inputValue(), value, `${name} is kept`); };
const disabled = (page, selector) => page.locator(selector).isDisabled();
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
    assert.equal(await page.inputValue("#tour-unit"), "", "with several choices none is preselected");
    assert.ok(await disabled(page, "#tour-date") && await disabled(page, "#tour-time") && await disabled(page, SUBMIT));
    const order = await page.evaluate(() => ["#tour-unit", "#tour-date", "#tour-time", '[data-testid="input-firstName"]'].map((selector) => document.querySelector(selector).getBoundingClientRect()).map(({ top, left }) => top * 10000 + left));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), "apartment, day, time, then details");
    await fill(page);
    await page.selectOption("#tour-unit", "101");
    await page.locator("#tour-date:not([disabled])").waitFor();
    assert.ok(await disabled(page, "#tour-time") && await disabled(page, SUBMIT));
    await page.selectOption("#tour-date", "2030/02/04");
    assert.ok(!(await disabled(page, "#tour-time")) && await disabled(page, SUBMIT));
    await page.selectOption("#tour-time", "2030/02/04 10:00");
    assert.ok(!(await disabled(page, SUBMIT)));
    await kept(page);
    await page.selectOption("#tour-unit", "102");
    await kept(page);
    assert.ok(await disabled(page, SUBMIT), "another apartment needs its own time");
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
    assert.equal(await page.getByRole("button", { name: /Book Another|Send Another/ }).count(), 0, "no link to book again");
    assert.equal(await page.getByText("Your tour is booked").count(), 0);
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
    assert.equal(await page.inputValue("#tour-unit"), hasTourUnit ? "TOUR" : "101");
    await page.close();

    // The fee page: the waiting text shows only while there is no price.
    const waiting = /None listed right now\.|See live rents on the floor plan page\./;
    for (const [listed, priced] of [[[], false], [[unit("101")], true]]) {
      units = listed;
      await new Promise((done) => setTimeout(done, 10_500)); // the server keeps a list for ten seconds
      ({ page } = await open(width, paths.fees));
      const row = await page.locator("main section").first().locator("li").first().textContent();
      assert.equal(waiting.test(row), !priced, `waiting text with ${listed.length} listed: ${row}`);
      assert.equal(row.includes("From $1,500*"), priced);
      if (priced) await shot(page, `fees-${width}`);
      await page.close();
    }
  }
  assert.deepEqual(problems, [], "browser errors");
  process.stdout.write(`tour page browser checks passed at 390 and 1300 px (${hasTourUnit ? "with" : "without"} a tour unit)\n`);
} finally {
  await browser.close();
  server.kill("SIGTERM");
  api.close();
}
