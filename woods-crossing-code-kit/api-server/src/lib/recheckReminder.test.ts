import "../test/env";
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { testDatabase } from "../test/db";

process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
const { setMailTransportForTests } = await import("./mailer");
const { configureRecheckReminder, remindAboutRechecks } = await import("./recheckReminder");

let mail: string[] = [];
const day = (iso: string) => Date.parse(`${iso}T18:00:00Z`);
const items = [{ what: "Parking", checkedOn: "2030-03-10" }, { what: "Pet policy", checkedOn: "2030-06-01" }];
beforeEach(async () => {
  await testDatabase();
  mail = [];
  setMailTransportForTests(async (raw) => { mail.push(raw.replace(/^[A-Za-z0-9+/]{16,}={0,2}$/gm, (line) => Buffer.from(line, "base64").toString())); });
  configureRecheckReminder({ items, timeZone: "America/Chicago" });
});
afterEach(() => setMailTransportForTests(null));

it("sends one message when a yearly check is 30 days away and one when it is overdue", async () => {
  await remindAboutRechecks(day("2031-02-07"));
  assert.equal(mail.length, 0);
  await remindAboutRechecks(day("2031-02-08"));
  await remindAboutRechecks(day("2031-02-20"));
  configureRecheckReminder({ items, timeZone: "America/Chicago" });
  await remindAboutRechecks(day("2031-02-21"));
  assert.equal(mail.length, 1, "a restart does not send it again");
  assert.match(mail[0], /Parking/);
  assert.doesNotMatch(mail[0], /Pet policy/);
  await remindAboutRechecks(day("2031-03-11"));
  await remindAboutRechecks(day("2031-03-12"));
  assert.equal(mail.length, 2);
});

it("tries again on a later visit when the message could not be sent", async () => {
  setMailTransportForTests(async () => { throw new Error("mail is down"); });
  await remindAboutRechecks(day("2031-02-08"));
  setMailTransportForTests(async (raw) => { mail.push(raw.replace(/^[A-Za-z0-9+/]{16,}={0,2}$/gm, (line) => Buffer.from(line, "base64").toString())); });
  configureRecheckReminder({ items, timeZone: "America/Chicago" });
  await remindAboutRechecks(day("2031-02-09"));
  assert.equal(mail.length, 1);
});

it("does nothing, and fails nothing, without a database", async () => {
  delete process.env.DATABASE_URL;
  await remindAboutRechecks(day("2031-02-08"));
  assert.equal(mail.length, 0);
  process.env.DATABASE_URL = "postgres://fixture.invalid/fixture";
});
