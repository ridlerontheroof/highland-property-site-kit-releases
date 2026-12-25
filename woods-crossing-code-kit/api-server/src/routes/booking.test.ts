import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { json, mockAppFolio } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";

process.env.APPFOLIO_STANDIN = "http://127.0.0.1:9";
const { default: app } = await import("../app");
const { setMailTransportForTests } = await import("../lib/mailer");
const { bookShowing } = await import("../lib/showings");
const { resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());

const TIME = "2030-02-04T10:00:00-06:00", SLOT = "2030/02/04 10:00";
/** As the real AppFolio answered: status 201, property time without an offset. */
const answered = (body: object) => json(body, { status: 201 });
let db: Awaited<ReturnType<typeof testDatabase>>;
let writes: string[] = [], mail: string[] = [];
let showing: () => Response | Promise<Response>;

beforeEach(async () => {
  db = await testDatabase();
  writes = []; mail = [];
  showing = () => answered({ start_at: SLOT });
  resetAvailabilityCacheForTests();
  setMailTransportForTests(async (raw) => { mail.push(raw); });
  mockAppFolio();
  const appfolio = globalThis.fetch;
  mock.method(globalThis, "fetch", async (input: any, init: RequestInit = {}) => {
    const url = String(input);
    if (url.includes("/availabilities")) return json({ prospect_scheduled_showing_duration: 30, availabilities_by_date: [{ date: "2030-02-04", timeslots: [{ time: TIME, agent_id: 7 }] }, { date: "2030-02-05", timeslots: [{ time: "2030-02-05T10:00:00-06:00", agent_id: 7 }] }] });
    if (url.includes("identity_verifications")) return json({ enabled: false });
    if (url.endsWith("/api/guest_cards")) { writes.push("card"); return json({ guest_card_id: writes.length }); }
    if (url.endsWith("/api/showings")) { writes.push("showing"); return showing(); }
    return appfolio(input, init);
  });
});
afterEach(() => { mock.restoreAll(); setMailTransportForTests(null); delete process.env.TOUR_CLOSED_DATES; delete process.env.TOUR_MINIMUM_NOTICE_HOURS; process.env.APPFOLIO_STANDIN = "http://127.0.0.1:9"; });

const person = { firstName: "Ada", lastName: "Tester", email: "ada@example.invalid", phone: "5550100100" };
const book = (requestKey: string, extra: object = {}) => call("/api/showings/book", { requestKey, unit: "101", slotTime: SLOT, agentId: 7, elapsedMs: 9000, ...person, ...extra });
/** Frees the held time, as five minutes passing would. */
const freeTime = () => db.run("DELETE FROM booking_holds");
const count = (kind: string) => writes.filter((entry) => entry === kind).length;

it("books once for one request key and reports success only for the same start time", async () => {
  const first = await book("key-000001");
  assert.equal(first.status, 201);
  assert.equal(first.body.status, "booked");
  const again = await book("key-000001");
  assert.deepEqual(again, first);
  assert.equal(count("showing"), 1);
});

it("accepts an ISO start time that carries an offset", async () => {
  showing = () => answered({ start_at: TIME });
  assert.equal((await book("key-000010")).body.status, "booked");
});

it("accepts the start time from showing.start_at", async () => {
  showing = () => answered({ showing: { start_at: SLOT } });
  assert.equal((await book("key-000009")).body.status, "booked");
});

for (const [name, answer] of [
  ["another time", () => answered({ start_at: "2030/02/04 11:00" })],
  ["an unreadable time", () => answered({ start_at: "2030/02/04 10:00 CST" })],
  ["an ISO time without an offset", () => answered({ start_at: "2030-02-04T10:00:00" })],
  ["no time", () => json({})],
  ["the time only under another name", () => answered({ startAt: SLOT })],
  ["a server error", () => new Response("down", { status: 503 })],
  ["no answer", () => Promise.reject(new Error("timed out"))],
] as const) {
  it(`with ${name} the booking is being checked, with no rebooking link, and leasing is told`, async () => {
    showing = answer;
    const res = await book("key-000002");
    assert.equal(res.status, 202);
    assert.deepEqual(res.body, { status: "checking" });
    assert.match(Buffer.from(mail.join("").match(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=]+)/)![1], "base64").toString(), /BOOKING BEING CHECKED/);
    const [lead] = await db.rows("leads");
    assert.ok(lead.notified_at);
    assert.equal((await book("key-000002")).status, 202);
    assert.equal(count("showing"), 1);
  });
}

it("a clear refusal is a failure, and the time and guest card are free again", async () => {
  showing = () => new Response("", { status: 422 });
  const res = await book("key-000003");
  assert.equal(res.status, 502);
  assert.equal((await db.rows("booking_holds")).length, 0);
  assert.equal((await db.rows("booking_attempts")).length, 0);
  assert.equal((await db.rows("renter_guest_cards")).length, 0);
});

it("a held time cannot be taken by a second attempt", async () => {
  await book("key-000004");
  const second = await book("key-000005", { email: "bo@example.invalid" });
  assert.equal(second.status, 409);
  assert.equal(second.body.error, "slot_taken");
  assert.equal(count("showing"), 1);
});

it("reuses a guest card only for the same email and phone, and never returns its number", async () => {
  const first = await book("key-card-1");
  assert.equal(count("card"), 1);
  await freeTime();
  await book("key-card-2", { email: "ADA@example.invalid", phone: "+1 (555) 010-0100" });
  assert.equal(count("card"), 1, "same renter");
  await freeTime();
  await book("key-card-3", { phone: "5550199999" });
  assert.equal(count("card"), 2, "another phone number is another renter");
  await freeTime();
  await book("key-card-4", { email: "other@example.invalid" });
  assert.equal(count("card"), 3, "another renter's email never picks up the first card");
  assert.ok(!/guestCard|guest_card|jwt/i.test(JSON.stringify(first.body)));
  assert.equal((await call("/api/showings/contact", { ...person, unit: "101" }).catch(() => ({ status: 404 }))).status, 404);
});

it("if the database fails right after the AppFolio call, leasing is still emailed", async () => {
  for (const [key, answer, subject] of [["key-db-001", () => json({}), /BOOKING BEING CHECKED/], ["key-db-002", () => answered({ start_at: SLOT }), /BOOKED IN APPFOLIO, BUT NOT RECORDED/]] as const) {
    db = await testDatabase();
    mail = [];
    showing = async () => { await db.breakAll(); return answer(); };
    const res = await book(key);
    assert.ok(res.status === 201 || res.status === 202);
    assert.equal(mail.length, 1);
    assert.match(Buffer.from(mail[0].match(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=]+)/)![1], "base64").toString(), subject);
  }
});

it("one email address has a daily limit of booking attempts", async () => {
  showing = () => new Response("", { status: 422 });
  for (const n of [1, 2, 3]) assert.equal((await book(`key-limit-${n}`)).status, 502);
  assert.equal((await book("key-limit-4")).status, 429);
  assert.equal(count("showing"), 3);
});

it("closed dates and minimum notice remove times and refuse them", async () => {
  process.env.TOUR_CLOSED_DATES = "2030-02-04";
  const slots = await call("/api/showings/slots?unit=101");
  assert.deepEqual(slots.body.days.map((day: any) => day.date), ["2030/02/05"]);
  assert.equal((await book("key-000006")).status, 409);
  delete process.env.TOUR_CLOSED_DATES;
  process.env.TOUR_MINIMUM_NOTICE_HOURS = "1000000";
  assert.equal((await book("key-000007")).status, 409);
  assert.equal(count("showing"), 0);
});

it("guard: a preview or test run reads real times and never writes", async () => {
  delete process.env.APPFOLIO_STANDIN;
  assert.equal((await call("/api/showings/slots?unit=101")).body.days.length, 2);
  assert.deepEqual((await book("key-000008")).body, { status: "preview" });
  await assert.rejects(bookShowing({ listableUid: "x", guestCardId: "1", slotTime: SLOT, agentId: 7, durationMinutes: 30 }), /writes are held/);
  assert.deepEqual(writes, []);
});
