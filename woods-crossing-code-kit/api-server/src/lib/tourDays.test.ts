import "../test/env";
import assert from "node:assert/strict";
import { afterEach, it, mock } from "node:test";
import { addDays, answer, type Calendar } from "../test/tourCalendar";

const { fetchShowingAvailabilities, MAX_FORWARD_REQUESTS, AVAILABILITY_TIME_LIMIT_MS, TOUR_DAYS_AHEAD } = await import("./showings");
afterEach(() => { mock.restoreAll(); mock.timers.reset(); });

const TODAY = "2030/02/04", START = "02/04/2030";
const SIX = ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];
let asked: string[] = [];

/** `fail` names requests, counted from 1, that AppFolio does not answer. */
function appfolio(calendar: Calendar, { fail = [] as number[], each = () => {} } = {}) {
  asked = [];
  mock.method(globalThis, "fetch", async (input: any) => {
    const url = String(input);
    asked.push(new URL(url).searchParams.get("start_date")!);
    each();
    return fail.includes(asked.length) ? new Response("down", { status: 503 }) : answer(url, calendar);
  });
}
const read = () => fetchShowingAvailabilities("uid", START, true, { daysAhead: TOUR_DAYS_AHEAD });
const times = (result: Awaited<ReturnType<typeof read>>) => result.days.flatMap((day) => day.slots.map((slot) => slot.time));
const busy = (until = addDays(TODAY, 60)): Calendar => ({ times: () => SIX, until });

it("reads forward until fourteen days are covered, in order and without repeats", async () => {
  appfolio(busy());
  const result = await read();
  assert.deepEqual(asked, ["02/04/2030", "02/08/2030", "02/12/2030", "02/16/2030"]);
  assert.deepEqual(result.days.map((day) => day.date), Array.from({ length: 14 }, (_, i) => addDays(TODAY, i)));
  assert.equal(times(result).length, 84);
  assert.deepEqual(times(result), [...new Set(times(result))].sort());
  assert.equal(result.stoppedEarly, undefined);
});

it("finds times that start after the first answer, listing empty days too", async () => {
  appfolio({ times: (date) => (date >= addDays(TODAY, 9) ? ["10:00"] : []), until: addDays(TODAY, 60) });
  // The first answer is empty and suggests nothing: reading forward still finds them.
  assert.equal(times(await read()).length, 5);
});

it("does not assume four days, and drops days AppFolio repeats", async () => {
  appfolio({ ...busy(), window: 3 });
  assert.equal((await read()).days.length, 14);
  mock.restoreAll();
  appfolio({ ...busy(), window: 9 });
  const wide = await read();
  assert.equal(wide.days.length, 14);
  assert.deepEqual(asked, ["02/04/2030", "02/13/2030"]);
  mock.restoreAll();
  // An answer that starts earlier than asked repeats days already held.
  let first = true;
  mock.method(globalThis, "fetch", async (input: any) => {
    const url = new URL(String(input));
    if (first) { first = false; return answer(url.href, busy()); }
    url.searchParams.set("start_date", "02/06/2030");
    return answer(url.href, { ...busy(), window: 12 });
  });
  const repeated = await read();
  assert.equal(repeated.days.length, 14);
  assert.equal(times(repeated).length, 84);
});

it("stops when AppFolio says there is nothing later", async () => {
  appfolio(busy(addDays(TODAY, 5)));
  const result = await read();
  assert.equal(asked.length, 2);
  assert.equal(result.days.length, 6);
  assert.equal(result.futureAvailabilitiesExist, false);
});

it("keeps the times already found when a later request fails", async () => {
  appfolio(busy(), { fail: [3] });
  const result = await read();
  assert.equal(result.days.length, 8);
  assert.equal(result.stoppedEarly, "error");
});

it("treats a failed first request as an error, never as no times", async () => {
  appfolio(busy(), { fail: [1] });
  await assert.rejects(read(), /availabilities failed/);
  mock.restoreAll();
  // Nothing found yet and then a failure: unknown, so still an error.
  appfolio({ times: () => [], until: addDays(TODAY, 60) }, { fail: [2] });
  await assert.rejects(read(), /availabilities failed/);
});

it("has a hard cap on requests", async () => {
  appfolio({ ...busy(), window: 1 });
  const result = await read();
  assert.equal(asked.length, 1 + MAX_FORWARD_REQUESTS);
  assert.equal(result.stoppedEarly, "cap");
});

it("has a total time limit", async () => {
  let now = Date.parse("2030-02-04T12:00:00Z");
  mock.timers.enable({ apis: ["Date"], now });
  appfolio(busy(), { each: () => { now += AVAILABILITY_TIME_LIMIT_MS / 2; mock.timers.setTime(now); } });
  const result = await read();
  assert.equal(asked.length, 2);
  assert.equal(result.stoppedEarly, "time");
  assert.equal(result.days.length, 8);
});

it("keeps the jump-ahead guards, then reads on from the window they return", async () => {
  const opens = addDays(TODAY, 6);
  let calls = 0;
  mock.method(globalThis, "fetch", async (input: any) => {
    const url = String(input);
    const response = answer(url, { times: (date) => (date >= opens ? ["10:00"] : []), until: addDays(TODAY, 60) });
    calls += 1;
    if (calls > 2) return response;
    return new Response(JSON.stringify({ ...(await response.json()), first_available_date: opens.replaceAll("/", "-") }), { headers: { "content-type": "application/json" } });
  });
  const result = await read();
  assert.equal(result.days[0].date, addDays(opens, -1), "one day before the suggested date");
  assert.equal(result.days.at(-1)!.date, addDays(TODAY, 13));
});

it("reads one window only when asked for no days ahead, as booking does", async () => {
  appfolio(busy());
  await fetchShowingAvailabilities("uid", "02/15/2030", false);
  assert.deepEqual(asked, ["02/15/2030"]);
});
