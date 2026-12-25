import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, it, mock } from "node:test";
import { json } from "../test/appfolioMock";

process.env.APPFOLIO_STANDIN = "http://127.0.0.1:9";
const { bookShowing, returnedStartTimes } = await import("./showings");

const startedIn = process.env.TZ;
afterEach(() => mock.restoreAll());
after(() => { if (startedIn === undefined) delete process.env.TZ; else process.env.TZ = startedIn; });

const CENTRAL = "America/Chicago";
const read = (value: unknown, zone = CENTRAL) => returnedStartTimes(value, zone).map((ms) => new Date(ms).toISOString()).sort();
/** Books `slot` for the property (Central time) against an AppFolio that answers `body`. */
async function booked(slot: string, body: object): Promise<boolean> {
  mock.restoreAll();
  mock.method(globalThis, "fetch", async () => json(body, { status: 201 }));
  return (await bookShowing({ listableUid: "uid", guestCardId: "1", slotTime: slot, agentId: 7, durationMinutes: 30 })).confirmed;
}

// The server's own time zone must never matter.
for (const server of ["UTC", "Asia/Tokyo"]) {
  const on = (name: string, run: () => unknown) => it(`${name} (server on ${server})`, async () => { process.env.TZ = server; await run(); });

  on("the server clock is set as named", () => assert.equal(new Date(Date.UTC(2026, 11, 30)).getTimezoneOffset(), server === "UTC" ? 0 : -540));

  on("confirms the exact answer of the real booking", async () => {
    assert.deepEqual(read("2026/12/30 16:45"), ["2026-12-30T22:45:00.000Z"]);
    assert.equal(await booked("2026/12/30 16:45", { start_at: "2026/12/30 16:45" }), true);
    assert.equal(await booked("2026/12/30 16:45", { start_at: "2026/12/30 16:45:00" }), true);
    assert.equal(await booked("2026/12/30 16:45", { showing: { start_at: "2026/12/30 16:45" } }), true);
  });

  on("confirms a summer date", async () => {
    assert.deepEqual(read("2027/07/15 16:45"), ["2027-07-15T21:45:00.000Z"]);
    assert.equal(await booked("2027/07/15 16:45", { start_at: "2027/07/15 16:45" }), true);
  });

  on("handles the spring clock change", async () => {
    assert.deepEqual(read("2027/03/14 01:59"), ["2027-03-14T07:59:00.000Z"]);
    assert.deepEqual(read("2027/03/14 02:00"), []);
    assert.deepEqual(read("2027/03/14 02:30"), []);
    assert.deepEqual(read("2027/03/14 03:00"), ["2027-03-14T08:00:00.000Z"]);
    assert.equal(await booked("2027/03/14 03:00", { start_at: "2027/03/14 03:00" }), true);
    assert.equal(await booked("2027/03/14 03:30", { start_at: "2027/03/14 02:30" }), false);
  });

  on("accepts either reading of the hour the fall change repeats", async () => {
    assert.deepEqual(read("2027/11/07 01:30"), ["2027-11-07T06:30:00.000Z", "2027-11-07T07:30:00.000Z"]);
    assert.deepEqual(read("2027/11/07 02:00"), ["2027-11-07T08:00:00.000Z"]);
    assert.equal(await booked("2027/11/07 01:30", { start_at: "2027/11/07 01:30" }), true);
  });

  on("does not confirm a wrong or missing time", async () => {
    for (const body of [{ start_at: "2026/12/30 17:45" }, { start_at: "2026/12/31 16:45" }, { start_at: "2026/12/30 16:45:30" }, { start_at: "2026-12-30T16:45:00Z" }, {}, { start_at: null }, { start_at: 1798670700000 }, { startAt: "2026/12/30 16:45" }]) {
      assert.equal(await booked("2026/12/30 16:45", body), false, JSON.stringify(body));
    }
  });

  on("cannot read other formats, impossible dates or anything extra", () => {
    for (const value of ["", "tomorrow", "2026/12/30", "16:45", "2026/12/30 4:45", "2026/12/30 16:45 ", " 2026/12/30 16:45", "2026/12/30 16:45\n", "2026/12/30 16:45 CST", "2026/12/30 16:45-06:00", "2026/12/30 16:45:00.000", "2026-12-30 16:45",
      "2026-12-30T16:45:00", "2026/02/29 10:00", "2026/04/31 10:00", "2026/13/01 10:00", "2026/00/10 10:00", "2026/12/30 24:00", "2026/12/30 16:60", "2026/12/30 16:45:60",
      "2026-02-30T10:00:00-06:00", "2026-12-30T16:45:00-06:00x", "2026-12-30T16:45:00-15:00", "Wed, 30 Dec 2026 22:45:00 GMT"]) {
      assert.deepEqual(read(value), [], JSON.stringify(value));
    }
  });

  on("still reads ISO values that carry an offset", () => {
    for (const value of ["2026-12-30T16:45:00-06:00", "2026-12-30T16:45-06:00", "2026-12-30T16:45:00-0600", "2026-12-30T22:45:00Z", "2026-12-30T22:45:00.000Z", "2026-12-31T07:45:00+09:00"]) {
      assert.deepEqual(read(value), ["2026-12-30T22:45:00.000Z"], value);
    }
  });

  on("reads wall time in the property's zone outside Central", () => {
    assert.deepEqual(read("2026/12/30 16:45", "America/New_York"), ["2026-12-30T21:45:00.000Z"]);
    assert.deepEqual(read("2026/12/30 16:45", "America/Los_Angeles"), ["2026-12-31T00:45:00.000Z"]);
    // Arizona keeps one offset all year.
    assert.deepEqual(read("2027/07/15 16:45", "America/Phoenix"), ["2027-07-15T23:45:00.000Z"]);
    assert.deepEqual(read("2027/03/14 02:30", "America/Phoenix"), ["2027-03-14T09:30:00.000Z"]);
  });
}
