import "../test/env";
import assert from "node:assert/strict";
import { after, afterEach, beforeEach, it, mock } from "node:test";
import { json, mockAppFolio } from "../test/appfolioMock";
import { testDatabase } from "../test/db";
import { client } from "../test/http";

const { default: app } = await import("../app");
const { setMailTransportForTests } = await import("../lib/mailer");
const { sweepUnnotifiedLeads } = await import("../lib/leadNotificationRetry");
const { resetAvailabilityCacheForTests } = await import("./availability");
const server = app.listen(0, "127.0.0.1");
const call = client(server);
after(() => server.close());

let db: Awaited<ReturnType<typeof testDatabase>>;
let cards = 0;
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));
beforeEach(async () => {
  db = await testDatabase();
  cards = 0;
  process.env.APPFOLIO_STANDIN = "http://127.0.0.1:9";
  resetAvailabilityCacheForTests();
  setMailTransportForTests(async () => {});
  mockAppFolio();
  const appfolio = globalThis.fetch;
  mock.method(globalThis, "fetch", async (input: any, init: RequestInit = {}) => {
    if (String(input).endsWith("/api/guest_cards")) { cards += 1; return json({ guest_card_id: 5 }); }
    return appfolio(input, init);
  });
});
afterEach(() => { mock.restoreAll(); setMailTransportForTests(null); });

const lead = (extra: object) => call("/api/leads", { type: "tour", firstName: "Ada", lastName: "Tester", email: "ada@example.invalid", phone: "5550100100", elapsedMs: 9000, ...extra });

it("a lead with no apartment chosen never becomes a guest card", async () => {
  for (const extra of [{}, { unit: "" }, { unit: "  " }, { unit: "TOUR" }, { type: "contact" }, { type: "contact", unit: "101" }]) {
    assert.equal((await lead(extra)).status, 201);
  }
  await settle();
  assert.equal(cards, 0);
  assert.ok((await db.rows("leads")).every((row) => row.notified_at), "each went to the leasing inbox");
});

it("an apartment lead makes one guest card and is recorded as accepted", async () => {
  await lead({ unit: "101" });
  await settle();
  await lead({ unit: "101" });
  await settle();
  assert.equal(cards, 1);
  assert.equal((await db.rows("lead_appfolio")).length, 2);
});

it("guard: a preview or test run sends no guest card", async () => {
  delete process.env.APPFOLIO_STANDIN;
  await lead({ unit: "101" });
  await settle();
  assert.equal(cards, 0);
});

it("a lead that was neither emailed nor accepted shows in the health check and is retried", async () => {
  setMailTransportForTests(async () => { throw new Error("no mail settings"); });
  await lead({ type: "contact" });
  await settle();
  await db.run("UPDATE leads SET created_at = '2030-01-01T00:00:00Z'");
  const soon = new Date("2030-01-01T01:00:00Z");
  mock.timers.enable({ apis: ["Date"], now: soon });
  const waiting = await call("/api/healthz");
  assert.equal(waiting.status, 200);
  assert.deepEqual(waiting.body.leadDelivery, { status: "attention", undelivered: 1 });
  setMailTransportForTests(async () => {});
  await sweepUnnotifiedLeads(soon);
  assert.deepEqual((await call("/api/healthz")).body.leadDelivery, { status: "ok", undelivered: 0 });
  mock.timers.reset();
});

it("a retried email still names the apartment and the campaign", async () => {
  setMailTransportForTests(async () => { throw new Error("mail down"); });
  await lead({ unit: "101", source: "Website (SpringCampaign)" });
  await settle();
  await db.run("UPDATE leads SET created_at = '2030-01-01T00:00:00Z'");
  const sent: string[] = [];
  setMailTransportForTests(async (raw) => { sent.push(raw); });
  await sweepUnnotifiedLeads(new Date("2030-01-01T01:00:00Z"));
  const text = [...sent[0].matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=]+)/g)].map((match) => Buffer.from(match[1], "base64").toString()).join("\n");
  assert.match(text, /101/);
  assert.match(text, /SpringCampaign/);
});
