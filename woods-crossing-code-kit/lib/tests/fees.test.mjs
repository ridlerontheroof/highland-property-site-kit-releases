import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { feeScheduleErrors, formatFeeValue, REQUIRED_FEE_IDS, rentDisclosure } from "../fees/index.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

test("every required charge must be stated", () => {
  assert.deepEqual(feeScheduleErrors(fixture().content.fees), []);
  assert.match(feeScheduleErrors(null)[0], /no default amounts/);
  for (const group of ["moveIn", "parkingStorage"]) for (const id of REQUIRED_FEE_IDS[group]) {
    const { fees } = fixture().content;
    fees[group] = fees[group].filter((item) => item.id !== id);
    assert.ok(feeScheduleErrors(fees).some((error) => error.includes(`missing "${id}"`)), id);
  }
  for (const key of ["confirmedOn", "pricingRule", "monthly", "insurance", "includedInRent", "residentPaidUtilities"]) {
    const { fees } = fixture().content;
    delete fees[key];
    assert.ok(feeScheduleErrors(fees).length > 0, key);
  }
});

test("a charge without an amount or text is refused", () => {
  for (const broken of [{}, { amounts: [] }, { amounts: [{}] }, { amounts: [{ amount: "50" }] }, { amounts: [{ amount: -1 }] }, { text: " " }, { text: "x", amounts: [{ amount: 1 }] }]) {
    const { fees } = fixture().content;
    fees.moveIn[1] = { id: "application-fee", label: "Application fee", ...broken };
    assert.ok(feeScheduleErrors(fees).length > 0, JSON.stringify(broken));
  }
});

test("amounts read clearly", () => {
  assert.equal(formatFeeValue({ id: "security-deposit", amounts: [{ amount: 0 }] }), "No security deposit ($0)");
  assert.equal(formatFeeValue({ id: "pet-rent", amounts: [{ amount: 0 }] }), "None ($0)");
  assert.equal(formatFeeValue({ id: "a", refundable: false, amounts: [{ amount: 1250, for: "one dog" }, { amount: 37.5, per: "cat" }] }), "$1,250 for one dog; $37.50 per cat, non-refundable");
  assert.equal(formatFeeValue({ id: "a", amounts: [{ amount: 100, per: "month", bedrooms: [0, 1, 2] }] }), "$100 per month (studio, one-bedroom and two-bedroom)");
});

test("rent lines name each required monthly charge for that home size", () => {
  const charge = (id, shortLabel, amounts, requiredWithRent = true) => ({ id, shortLabel, amounts, requiredWithRent });
  const fees = { monthly: [charge("u", "utility fee", [{ amount: 85, bedrooms: [1] }, { amount: 115, bedrooms: [2] }]), charge("t", "trash fee", [{ amount: 11 }]), charge("o", "optional fee", [{ amount: 9 }], false)] };
  assert.equal(rentDisclosure(fees, 1), "Plus an $85 monthly utility fee and an $11 monthly trash fee.");
  assert.equal(rentDisclosure(fees, 2), "Plus a $115 monthly utility fee and an $11 monthly trash fee.");
  assert.throws(() => rentDisclosure(fees, 3), /no amount for three-bedroom homes/);
  assert.equal(rentDisclosure({ monthly: [charge("u", "utility fee", [{ amount: 0 }])] }, 1), null);
});

test("launch needs both fees and pets; a draft can leave them out", () => {
  for (const key of ["fees", "pets"]) {
    const { config, content } = fixture();
    content[key] = null;
    assert.throws(() => buildSiteFacts({ config, content, today: TODAY }), /no default/);
    const draft = buildSiteFacts({ config, content, today: TODAY, requireAll: false });
    assert.equal(draft[key], null);
    assert.ok(!draft.routes.some((route) => route.path === (key === "fees" ? "/fees" : "/pet-policy")));
  }
});

test("pet fees on /fees are the ones on /pet-policy", () => {
  const facts = buildSiteFacts({ ...fixture(), today: TODAY });
  assert.deepEqual(facts.fees.sections.find((section) => section.id === "pets").lines, facts.pets.feeLines);
});

test("the content schema is valid JSON and covers the fee and pet fields", () => {
  const schema = JSON.parse(readFileSync(new URL("../../config/property-content.schema.json", import.meta.url), "utf8"));
  const { content } = fixture();
  for (const key of Object.keys(content)) assert.ok(key in schema.properties, key);
  for (const key of ["fees", "pets"]) for (const field of Object.keys(content[key])) assert.ok(field in schema.properties[key].properties, `${key}.${field}`);
});
