import assert from "node:assert/strict";
import test from "node:test";
import { renderLiveSection } from "../ai-readable/live.mjs";
import { bypassProblem, FEE_PENDING, feeScheduleErrors } from "../fees/index.mjs";
import { propertyErrors } from "../property-checks.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

const slug = "example-property";
const record = (fee, extra = {}) => ({ fee, property: slug, reason: "Waiting for the owner's figure", approvedBy: "Joe Ridler", approvedOn: "2030-01-01", words: "Launch without it until the 31st.", expiresOn: "2030-01-31", ...extra });
/** The fixture with one required fee taken out and any records given. */
function without(fee, records) {
  const selected = fixture();
  selected.content.fees.moveIn = selected.content.fees.moveIn.filter((item) => item.id !== fee);
  if (records) selected.content.fees.bypasses = records;
  return selected;
}
const errors = ({ config, content }, today = TODAY) => propertyErrors({ config, content, today }).join("\n");
const facts = ({ config, content }, today = TODAY) => buildSiteFacts({ config, content, today });

test("a missing required fee blocks the launch", () => {
  assert.match(errors(without("admin-fee")), /missing "admin-fee"/);
});

test("the owner's complete, current record bypasses that one fee and never states an amount", () => {
  const selected = without("admin-fee", [record("admin-fee")]);
  assert.equal(errors(selected), "");
  const built = facts(selected);
  assert.deepEqual(built.feesPending, ["Administrative fee"]);
  const line = built.fees.sections.flatMap((section) => section.lines).find((entry) => entry.id === "admin-fee");
  assert.equal(line.value, FEE_PENDING);
  assert.equal(facts(fixture()).feesPending.length, 0);
});

test("guard: an expired, incomplete, foreign or unauthorized record blocks again", () => {
  for (const [change, why] of [
    [{ expiresOn: "2030-01-01" }, /expired on 2030-01-01/],
    [{ words: "" }, /is missing words/],
    [{ reason: undefined }, /is missing reason/],
    [{ approvedBy: "Someone Else" }, /not authorized by Joe Ridler/],
    [{ property: "another-property" }, /another property/],
    [{ approvedOn: "2030-02-01" }, /future/],
    [{ expiresOn: "2030-02-30" }, /real approvedOn and expiresOn/],
  ]) {
    const bad = record("admin-fee", change);
    assert.match(bypassProblem(bad, { slug, today: TODAY }), why);
    const selected = without("admin-fee", [bad]);
    assert.match(errors(selected), /missing "admin-fee"/);
    assert.throws(() => facts(selected), why);
  }
  assert.match(errors(without("admin-fee", [record("application-fee")])), /missing "admin-fee"/, "one record covers one fee");
});

test("guard: no environment setting or general switch bypasses a fee", () => {
  process.env.FEE_BYPASS = process.env.SKIP_FEES = "1";
  const selected = without("admin-fee");
  selected.config.skipFees = true;
  assert.match(errors(selected), /missing "admin-fee"/);
  assert.ok(feeScheduleErrors(without("admin-fee", [record("admin-fee")]).content.fees).length, "a record without a property and date does nothing");
  delete process.env.FEE_BYPASS; delete process.env.SKIP_FEES;
});

test("a charge shown with rent can be bypassed for the home size that lacks it, and a pet fee too", () => {
  const selected = fixture();
  selected.content.fees.monthly[0].amounts = [{ amount: 33, per: "month", bedrooms: [5] }];
  selected.content.pets.fees = selected.content.pets.fees.filter((item) => item.id !== "pet-deposit");
  assert.ok(errors(selected));
  selected.content.fees.bypasses = [record("utility-fee"), record("pet-deposit")];
  assert.equal(errors(selected), "");
  const built = facts(selected);
  assert.deepEqual(built.feesPending.sort(), ["Monthly utility fee", "Pet deposit"]);
  assert.ok(Object.values(built.rentDisclosures).every((text) => text === null), "no amount is guessed");
  const text = renderLiveSection({ units: [{ unit: "1", bedrooms: 2, rent: 1000 }], updatedAt: "2030-01-02T12:00:00Z" }, { origin: "https://x.invalid", contactPath: "/c", unitsPath: "/u", timezone: "America/Chicago", feesPending: built.feesPending, feesPath: "/fees" });
  assert.match(text, /A fee is being confirmed \(.*\)\. Fee list: https:\/\/x\.invalid\/fees/);
});

test("guard: a launch records each fee's source and approver", () => {
  const launch = (selected) => propertyErrors({ ...selected, today: TODAY, launching: true, registry: null }).join("\n");
  assert.doesNotMatch(launch(fixture()), /does not record/);
  const selected = fixture();
  delete selected.content.fees.moveIn[0].source;
  delete selected.content.pets.fees[0].approvedBy;
  assert.match(launch(selected), /fee "security-deposit" does not record its source/);
  assert.match(launch(selected), /fee "pet-fee" does not record its approver/);
  assert.equal(errors(selected), "", "a draft or preview check does not ask yet");
});
