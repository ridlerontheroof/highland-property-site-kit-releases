import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { json, mockAppFolio } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";
import { addDays, answer } from "../test/tourCalendar";

process.env.APPFOLIO_STANDIN = "http://127.0.0.1:9";
process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
const { default: app } = await import("../app");
const { setMailTransportForTests } = await import("../lib/mailer");
const { propertyTodayMMDDYYYY } = await import("../lib/showings");
const { resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());

const [month, day, year] = propertyTodayMMDDYYYY().split("/");
const today = `${year}/${month}/${day}`;
let taken = new Set<string>(), reads = 0, booked: string[] = [];

beforeEach(async () => {
  await testDatabase();
  resetAvailabilityCacheForTests();
  setMailTransportForTests(async () => {});
  taken = new Set(); reads = 0; booked = [];
  mockAppFolio();
  const appfolio = globalThis.fetch;
  mock.method(globalThis, "fetch", async (input: any, init: RequestInit = {}) => {
    const url = String(input);
    if (url.includes("/availabilities")) { reads += 1; return answer(url, { times: (date) => ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00"].filter((time) => !taken.has(`${date} ${time}`)), until: addDays(today, 60) }); }
    if (url.includes("identity_verifications")) return json({ enabled: false });
    if (url.endsWith("/api/guest_cards")) return json({ guest_card_id: 1 });
    if (url.endsWith("/api/showings")) {
      const start = new Date(JSON.parse(String(init.body)).start_at);
      const wall = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(start).replace(",", "").replaceAll("-", "/");
      booked.push(wall);
      return json({ start_at: wall }, { status: 201 });
    }
    return appfolio(input, init);
  });
});
afterEach(() => { mock.restoreAll(); setMailTransportForTests(null); });

const book = (slotTime: string, requestKey: string, email = "ada@example.invalid") =>
  call("/api/showings/book", { requestKey, unit: "101", slotTime, agentId: 7, elapsedMs: 9000, firstName: "Ada", lastName: "Tester", email, phone: "5550100100" });

it("offers about eighty times over fourteen days and books on day 1 and on day 12", async () => {
  const slots = await call("/api/showings/slots?unit=101");
  assert.equal(slots.status, 200);
  assert.equal(slots.body.days.length, 14);
  assert.ok(slots.body.days.flatMap((entry: any) => entry.slots).length >= 78);
  assert.equal(slots.body.stoppedEarly, undefined);
  for (const [offset, requestKey, email] of [[1, "day-one-key", "ada@example.invalid"], [11, "day-twelve-key", "bo@example.invalid"]] as const) {
    const time = `${addDays(today, offset)} 14:00`;
    const before = reads;
    const res = await book(time, requestKey, email);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.status, "booked");
    assert.equal(reads - before, 1, "one fresh read of that date");
  }
  assert.deepEqual(booked, [`${addDays(today, 1)} 14:00`, `${addDays(today, 11)} 14:00`]);
});

it("never books a time that was taken after it was shown", async () => {
  await call("/api/showings/slots?unit=101");
  const time = `${addDays(today, 11)} 10:00`;
  taken.add(time);
  const res = await book(time, "taken-key-1");
  assert.equal(res.status, 409);
  assert.equal(res.body.error, "slot_taken");
  assert.deepEqual(booked, []);
});
