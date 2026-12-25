import "../test/env";
import assert from "node:assert/strict";
import { afterEach, it, mock } from "node:test";
import { json, mockAppFolio } from "../test/appfolioMock";
import { testDatabase } from "../test/db";

const { runTestBooking } = await import("./testBooking");
afterEach(() => mock.restoreAll());

it("makes a single real test booking and cannot run twice", async () => {
  await testDatabase();
  mockAppFolio();
  const appfolio = globalThis.fetch;
  const writes: string[] = [];
  const time = "2030-02-04T10:00:00-06:00";
  mock.method(globalThis, "fetch", async (input: any, init: RequestInit = {}) => {
    const url = String(input);
    if (url.includes("/availabilities")) return json({ prospect_scheduled_showing_duration: 30, availabilities_by_date: [{ date: "2030-02-04", timeslots: [{ time, agent_id: 7 }] }] });
    if (url.endsWith("/api/guest_cards")) { writes.push("card"); return json({ guest_card_id: 1 }); }
    if (url.endsWith("/api/showings")) { writes.push("showing"); return json({ start_at: "2030/02/04 10:00" }, { status: 201 }); }
    return appfolio(input, init);
  });
  const ask = { unit: "101", time: "2030/02/04 10:00", email: "owner@example.invalid", phone: "5550100100" };
  assert.equal(await runTestBooking({ ...ask, confirm: false }, () => {}), "listed");
  assert.deepEqual(writes, []);
  assert.equal(await runTestBooking({ ...ask, confirm: true }, () => {}), "booked");
  await assert.rejects(runTestBooking({ ...ask, confirm: true }, () => {}), /cannot run twice/);
  assert.deepEqual(writes, ["card", "showing"]);
});
