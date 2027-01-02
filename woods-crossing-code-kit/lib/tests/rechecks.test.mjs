import assert from "node:assert/strict";
import test from "node:test";
import { propertyErrors, propertyWarnings } from "../property-checks.mjs";
import { recheckItems, recheckReminders } from "../rechecks/index.mjs";
import { fixture } from "./fixtures.mjs";

/** The fixture with every fee and policy checked on one day. */
function checkedOn(day) {
  const selected = fixture();
  selected.content.fees.confirmedOn = day;
  selected.content.pets.policyCheckedOn = day;
  selected.config.legal.checkedOn = day;
  return selected;
}
const reminders = (selected, today) => recheckReminders(recheckItems(selected), today);

test("every fee and policy has a checked date, its own or the schedule's", () => {
  const selected = checkedOn("2030-03-10");
  selected.content.fees.parkingStorage[0].checkedOn = "2030-05-01";
  const items = recheckItems(selected);
  for (const what of ["Monthly utility fee", "Security deposit", "Parking", "Renter's liability insurance", "Monthly pet rent", "Pet policy", "Renter's insurance wording", "Privacy policy, terms and accessibility statement"]) assert.ok(items.some((item) => item.what === what), what);
  assert.equal(items.find((item) => item.what === "Parking").checkedOn, "2030-05-01");
  assert.equal(items.find((item) => item.what === "Storage").checkedOn, "2030-03-10");
});

test("the reminder comes 30 days before a year has passed, and changes once it has", () => {
  const selected = checkedOn("2030-03-10");
  assert.deepEqual(reminders(selected, "2031-02-07"), []);
  const [soon, ...rest] = reminders(selected, "2031-02-08");
  assert.deepEqual(rest, [], "one reminder for everything due on one day");
  assert.equal(soon.status, "soon");
  assert.equal(soon.dueOn, "2031-03-10");
  assert.match(soon.message, /by March 10, 2031.*last checked March 10, 2030.*Parking/s);
  assert.equal(reminders(selected, "2031-03-10")[0].status, "soon");
  assert.equal(reminders(selected, "2031-03-11")[0].status, "overdue");
});

test("one item checked again leaves the others due", () => {
  const selected = checkedOn("2030-03-10");
  selected.content.fees.parkingStorage[0].checkedOn = "2031-02-09";
  const [only, ...rest] = reminders(selected, "2031-02-10");
  assert.deepEqual(rest, []);
  assert.doesNotMatch(only.message, /Parking/);
  assert.match(only.message, /Storage/);
});

test("February 29 and an unreadable or missing date are handled", () => {
  assert.equal(recheckReminders([{ what: "A", checkedOn: "2032-02-29" }], "2033-02-20")[0].dueOn, "2033-02-28");
  for (const day of [undefined, "", "soon", "2030-02-31", "2031-01-01"]) assert.equal(recheckReminders([{ what: "A", checkedOn: day }], "2030-06-01")[0].status, "no-date", String(day));
});

test("it is only a reminder: it never stops a build or a launch", () => {
  const selected = checkedOn("2020-03-10");
  delete selected.content.pets.policyCheckedOn;
  selected.content.fees.moveIn[0].checkedOn = "not a date";
  const input = { ...selected, today: "2030-01-02", registry: null };
  assert.deepEqual(propertyErrors({ ...input, launching: true }), []);
  const warnings = propertyWarnings(input).join("\n");
  assert.match(warnings, /overdue/i);
  assert.match(warnings, /no checked date.*Pet policy/is);
});

test("a draft without fees or pets has nothing to remind about but the legal pages", () => {
  const selected = checkedOn("2030-03-10");
  selected.content.fees = null;
  selected.content.pets = null;
  assert.equal(recheckItems(selected).length, 1);
});
