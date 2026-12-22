import "../test/env";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { directory, down, html, json, listingUrl, mockAppFolio, REPORTS, vacancy } from "../test/appfolioMock";

const { fetchAvailability, resetTourUnitUidCacheForTests, resolveTourUnitListableUid, unitsWithUnreadMedia } = await import("./appfolio");
const { isSafeNextPageUrl } = await import("./appfolioReports");
const load = () => fetchAvailability("id", "secret");

afterEach(() => mock.restoreAll());

describe("availability feed", () => {
  it("lists posted homes in unit order with their listing text and photos", async () => {
    mockAppFolio();
    const { units } = await load();
    assert.deepEqual(units.map((u) => u.unit), ["101", "102"]);
    assert.equal(units[0].rent, 1900);
    assert.equal(units[0].listingUrl, listingUrl(1));
    assert.equal(units[0].marketingTitle, "Bright one bedroom");
    assert.equal(units[0].photos.length, 1);
  });

  it("leaves out homes that are not posted, re-rented, at another property, or the tour unit", async () => {
    mockAppFolio({
      vacancy: () => json({ results: [vacancy("101"), vacancy("102"), vacancy("103", { unit_status: "Notice-Rented" }), vacancy("104", { property_name: "Other" }), vacancy("Tour")] }),
      directory: () => json({ results: [directory("101"), directory("102", { posted_to_website: "No" }), directory("103"), directory("104"), directory("Tour")] }),
      listings: () => html(""),
    });
    assert.deepEqual((await load()).units.map((u) => u.unit), ["101"]);
  });

  it("reports an empty list only when AppFolio really answers with no rows", async () => {
    mockAppFolio({ vacancy: () => json({ results: [] }) });
    assert.deepEqual((await load()).units, []);
  });

  for (const [name, response] of [
    ["a body without results", () => json({ error: "x" })],
    ["results that are not rows", () => json({ results: ["101"] })],
    ["an HTML page", () => html("<p>Sign in</p>")],
    ["broken JSON", () => new Response("{", { headers: { "content-type": "application/json" } })],
    ["a server error", down],
  ] as const) {
    it(`fails on ${name} instead of reporting no homes`, async () => {
      mockAppFolio({ vacancy: response });
      await assert.rejects(load());
    });
  }

  it("reads every page and never sends credentials to another host", async () => {
    const next = `${REPORTS}/unit_vacancy.json?page=2`;
    mockAppFolio({ vacancy: (url) => json(url === next ? { results: [vacancy("102")] } : { results: [vacancy("101")], next_page_url: next }) });
    assert.equal((await load()).units.length, 2);
    mock.restoreAll();
    const { calls } = mockAppFolio({ vacancy: () => json({ results: [], next_page_url: "https://evil.example/unit_vacancy" }) });
    await assert.rejects(load(), /next_page_url/);
    assert.ok(calls.every((url) => url.startsWith("https://fixture.appfolio.com/")));
    assert.equal(isSafeNextPageUrl("http://fixture.appfolio.com/x", REPORTS), false);
  });

  it("fails when pages remain after the page limit", async () => {
    mockAppFolio({ vacancy: () => json({ results: [], next_page_url: `${REPORTS}/unit_vacancy.json?again` }) });
    await assert.rejects(load(), /Incomplete/);
  });

  it("uses either posting source, and fails when both are down", async () => {
    mockAppFolio({ directory: down });
    assert.equal((await load()).units.length, 2);
    mock.restoreAll();
    mockAppFolio({ listings: down });
    const payload = await load();
    assert.equal(payload.units.length, 2);
    assert.deepEqual([...unitsWithUnreadMedia(payload)].sort(), ["101", "102"]);
    mock.restoreAll();
    mockAppFolio({ directory: down, listings: down });
    await assert.rejects(load(), /posted-to-website/);
  });

  it("keeps a home whose detail page fails", async () => {
    mockAppFolio({ detail: (url) => (url === listingUrl(1) ? down() : html("")) });
    const payload = await load();
    assert.equal(payload.units.length, 2);
    assert.deepEqual([...unitsWithUnreadMedia(payload)], ["101"]);
  });
});

describe("tour unit lookup", () => {
  const rows = (...results: object[]) => ({ directory: () => json({ results }) });
  beforeEach(() => resetTourUnitUidCacheForTests());

  it("finds the unit by its exact name and caches the answer", async () => {
    const { calls } = mockAppFolio(rows(directory("Tournament 1"), directory("101", { unit_address: "Tour" }), directory("Tour")));
    assert.equal(await resolveTourUnitListableUid(), "uid-tour");
    assert.equal(await resolveTourUnitListableUid(), "uid-tour");
    assert.equal(calls.length, 1);
  });

  it("shares one request between visitors", async () => {
    const { calls } = mockAppFolio(rows(directory("Tour")));
    await Promise.all([resolveTourUnitListableUid(), resolveTourUnitListableUid()]);
    assert.equal(calls.length, 1);
  });

  it("answers null when the unit is missing or belongs to another property", async () => {
    mockAppFolio(rows(directory("101"), directory("Tour", { property_name: "Other" })));
    assert.equal(await resolveTourUnitListableUid(), null);
  });

  it("answers null when more than one unit matches", async () => {
    mockAppFolio(rows(directory("Tour"), directory("General Tour")));
    assert.equal(await resolveTourUnitListableUid(), null);
  });

  it("keeps the last known unit while the report is down", async () => {
    mockAppFolio(rows(directory("Tour")));
    await resolveTourUnitListableUid();
    mock.restoreAll();
    mock.timers.enable({ apis: ["Date"], now: Date.now() + 7 * 60 * 60 * 1000 });
    mockAppFolio({ directory: down });
    assert.equal(await resolveTourUnitListableUid(), "uid-tour");
    mock.timers.reset();
  });
});
