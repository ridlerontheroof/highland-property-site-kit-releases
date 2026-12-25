import assert from "node:assert/strict";
import test from "node:test";
import { mailSettingErrors } from "../mail-settings/index.mjs";
import { propertyErrors } from "../property-checks.mjs";
import { bookTour } from "../tour-booking.mjs";
import { tourRuleErrors } from "../tour-rules/index.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

test("guard: a site with a form and no mail settings fails and names them", () => {
  const { config } = fixture();
  const paths = { contact: "/contact" };
  assert.deepEqual(mailSettingErrors({ config, env: { GMAIL_APP_PASSWORD: "set" }, paths }), []);
  assert.match(mailSettingErrors({ config, env: {}, paths })[0], /Missing mail settings: GMAIL_APP_PASSWORD\./);
  config.email = {};
  assert.match(mailSettingErrors({ config, env: {}, paths })[0], /GMAIL_APP_PASSWORD, GMAIL_SMTP_USER, LEASING_INBOX_EMAIL, SEED_ALERT_EMAIL/);
  assert.deepEqual(mailSettingErrors({ config, env: {}, paths: {} }), []);
});

test("guard: closed dates and minimum notice must be real values", () => {
  assert.deepEqual(tourRuleErrors({ enabled: true, closedDates: ["2030-12-25"], minimumNoticeHours: 4 }), []);
  assert.equal(tourRuleErrors({ closedDates: ["2030-02-30"], minimumNoticeHours: -1 }).length, 2);
  const { config, content } = fixture();
  config.scheduleTour = { enabled: true, closedDates: ["soon"] };
  assert.ok(propertyErrors({ config, content, today: TODAY }).some((error) => /closedDates/.test(error)));
});

const payload = { type: "tour", firstName: "Ada", lastName: "T", email: "a@example.invalid", phone: "5550100100" };
const attempt = (book) => {
  const sent = [];
  const post = async (path, body) => { sent.push({ path, body }); return book(sent); };
  return { sent, outcome: bookTour({ post, payload, unit: "101", slot: { time: "2030/02/04 10:00", agentId: 7 }, requestKey: "key-000001" }) };
};
const refused = (error) => () => { throw Object.assign(new Error(error), { body: { error } }); };

test("the page reports only what the server confirmed, in one call with no card number", async () => {
  const { sent, outcome } = attempt(() => ({ status: "booked" }));
  assert.equal(await outcome, "booked");
  assert.deepEqual(sent.map(({ path }) => path), ["/api/showings/book"]);
  assert.ok(!("guestCardId" in sent[0].body));
  assert.equal(await attempt(() => ({ status: "checking" })).outcome, "checking");
  assert.equal(await attempt(refused("slot_taken")).outcome, "slot_taken");
  assert.equal(await attempt(refused("booking_failed")).outcome, "not_booked");
  assert.equal(await attempt(refused("contact_failed")).outcome, "not_booked");
});

test("with no answer the page asks again with the same key, then says it is being checked", async () => {
  const { sent, outcome } = attempt(() => { throw new TypeError("network"); });
  assert.equal(await outcome, "checking");
  assert.deepEqual(sent.map(({ body }) => body.requestKey), ["key-000001", "key-000001"]);
});
