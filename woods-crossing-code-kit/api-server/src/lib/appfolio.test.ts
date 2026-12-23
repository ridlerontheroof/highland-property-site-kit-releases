import "../test/env";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { directory, down, html, json, listingUid, listingUrl, mockAppFolio, REPORTS, vacancy } from "../test/appfolioMock";

const { fetchAvailability, isPropertyRow, normalizeRow, parseDetailPhotos, resetTourUnitUidCacheForTests, resolveTourUnitListableUid, unitsWithUnreadMedia } = await import("./appfolio");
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
    // Each home's own page still works while the listings page is down.
    assert.deepEqual(payload.units.map((u) => u.listingUrl), [listingUrl(1), listingUrl(2)]);
    assert.equal(unitsWithUnreadMedia(payload).size, 0);
    mock.restoreAll();
    mockAppFolio({ listings: down, detail: down });
    assert.deepEqual([...unitsWithUnreadMedia(await load())].sort(), ["101", "102"]);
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

/** Unit names and addresses are spelled the way real properties spell them. */
describe("homes with unusual names", () => {
  const card = (n: number, address: string) => `<a href="/listings/detail/${listingUid(n)}"><img data-original="https://images.cdn.appfolio.com/fixture/images/cover-${n}/medium.png"></a> ${address}`;
  const homes = ["8J", "A-104", "1200 - A01"];
  const rows = {
    vacancy: () => json({ results: homes.map((unit) => vacancy(unit)) }),
    directory: () => json({ results: homes.map((unit, i) => directory(unit, { rentable_uid: listingUid(i + 1) })) }),
  };

  it("finds the listing by its UID, however the address is written", async () => {
    mockAppFolio({ ...rows, listings: () => html([card(3, "1200 S Example St - 1200 - A01 Example City"), card(1, "12 N. Example Hwy - 8J Example City"), card(2, "7 W Example Ave A-104 Example City")].join("\n")) });
    const { units } = await load();
    assert.deepEqual(Object.fromEntries(units.map((u) => [u.unit, u.listingUrl])), { "8J": listingUrl(1), "A-104": listingUrl(2), "1200 - A01": listingUrl(3) });
    assert.ok(units.every((u) => u.photoUrl && u.marketingTitle));
  });

  it("never takes a listing of another property that has the same number", async () => {
    mockAppFolio({
      vacancy: () => json({ results: [vacancy("8")] }),
      directory: () => json({ results: [directory("8", { rentable_uid: listingUid(5) })] }),
      listings: () => html(card(9, "9 Other St Apt. 8 Example City")),
      detail: () => new Response(null, { status: 302, headers: { location: "/listings" } }),
    });
    const [unit] = (await load()).units;
    assert.equal(unit.listingUrl, null);
    assert.equal(unit.photoUrl, null);
  });

  it("uses a home's own page when the listings page leaves it out, once that page is live", async () => {
    const { calls } = mockAppFolio({ ...rows, listings: () => html(""), detail: (url) => (url === listingUrl(2) ? new Response(null, { status: 302, headers: { location: "/listings" } }) : url === listingUrl(3) ? down() : html("<p>Live</p>")) });
    const payload = await load();
    assert.deepEqual(Object.fromEntries(payload.units.map((u) => [u.unit, u.listingUrl])), { "8J": listingUrl(1), "A-104": null, "1200 - A01": null });
    // Only the page that failed may keep its last good photos. The other one has no listing.
    assert.deepEqual([...unitsWithUnreadMedia(payload)], ["1200 - A01"]);
    assert.equal(calls.filter((url) => url.includes("/detail/")).length, 3);
  });

  it("knows what is posted from the vacancy report when the directory is down", async () => {
    mockAppFolio({ vacancy: () => json({ results: [vacancy("8J", { posted_to_website: "Yes" }), vacancy("9J", { posted_to_website: "No" })] }), directory: down, listings: () => html(card(1, "12 N. Example Hwy - 8J Example City")) });
    const payload = await load();
    assert.deepEqual(payload.units.map((u) => u.unit), ["8J"]);
    // Its listing is unknown, not gone, so the last good link and photos stay.
    assert.deepEqual([...unitsWithUnreadMedia(payload)], ["8J"]);
  });

  it("fails instead of dropping homes when only a listings page it cannot read by name is left", async () => {
    mockAppFolio({ vacancy: rows.vacancy, directory: down, listings: () => html(card(1, "12 N. Example Hwy - 8J Example City")) });
    await assert.rejects(load(), /posted-to-website/);
  });
});

describe("whose homes are listed", () => {
  it("compares whole property names", () => {
    assert.equal(isPropertyRow({ property: "Big Fixture Property - 1 Big St", property_name: "Big Fixture Property" }), false);
    assert.equal(isPropertyRow({ property: "Fixture Property 2 - 1 Two St", property_name: "Fixture Property 2" }), false);
    assert.equal(isPropertyRow({ property: "Other - 1 Fixture Property Rd" }), false);
    assert.equal(isPropertyRow({ property: "Fixture Property - 1 Example St Example City" }), true);
    assert.equal(isPropertyRow({ property_name: " fixture  property " }), true);
  });

  it("fails when no unit belongs to the configured name, instead of saying that nothing is available", async () => {
    mockAppFolio({ vacancy: () => json({ results: [] }), directory: () => json({ results: [directory("101", { property_name: "Fixture Property East" })] }) });
    await assert.rejects(load(), /property name/);
  });
});

describe("listing values", () => {
  it("treats a zero rent or size as not filled in", () => {
    const unit = normalizeRow(vacancy("101", { advertised_rent: "0.00", sqft: "0" }));
    assert.equal(unit?.rent, null);
    assert.equal(unit?.sqft, null);
  });

  it("keeps gallery photos of every picture type", () => {
    const at = (path: string) => `https://images.cdn.appfolio.com/fixture/${path}`;
    const photos = ["images/a1/large.jpg", "images/a2/large.jpeg", "images/a3/large.png", "leads_marketing_photos/a4/original.png"].map(at);
    assert.deepEqual(parseDetailPhotos(photos.map((src) => `<img src="${src}">`).join("")), photos);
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
