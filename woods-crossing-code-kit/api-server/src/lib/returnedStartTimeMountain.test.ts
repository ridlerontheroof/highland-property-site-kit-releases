import "../test/env";
import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { json } from "../test/appfolioMock";

// A property outside Central time, set before the booking code reads its zone.
process.env.PROPERTY_TIMEZONE = "America/Denver";
process.env.APPFOLIO_STANDIN = "http://127.0.0.1:9";
const { bookShowing } = await import("./showings");

it("books for a Mountain time property, whatever the server's zone", async () => {
  for (const server of ["UTC", "America/Chicago"]) {
    process.env.TZ = server;
    mock.restoreAll();
    mock.method(globalThis, "fetch", async () => json({ start_at: "2026/12/30 16:45" }, { status: 201 }));
    const result = await bookShowing({ listableUid: "uid", guestCardId: "1", slotTime: "2026/12/30 16:45", agentId: 7, durationMinutes: 30 });
    assert.deepEqual([result.confirmed, result.startAt], [true, "2026-12-30T23:45:00.000Z"], server);
  }
  mock.restoreAll();
});
