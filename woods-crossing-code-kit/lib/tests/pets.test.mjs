import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCityRulesPass, evaluateCityRulesForSurfaces, extractReadableSurfacesFromHtml, resolvePropertyLocation } from "../jurisdiction/index.mjs";
import { buildPetPolicy, ILLINOIS_PET_POLICY } from "../pets/index.mjs";
import { fixture, illinoisFixture } from "./fixtures.mjs";

const hits = (config, text) => evaluateCityRulesForSurfaces(config, [{ page: "/x", surface: "html", text }]).violations.map((v) => v.standardId);

test("Illinois sites get the standard policy with their own fees", () => {
  for (const region of ["IL", "il", "Illinois"]) {
    const selected = illinoisFixture("Example City");
    selected.config.nap.region = region;
    const policy = buildPetPolicy(selected);
    assert.equal(policy.standard, "STD-2026-6");
    assert.equal(policy.headline, ILLINOIS_PET_POLICY.headline);
    assert.equal(policy.feeLines.find((line) => line.id === "pet-fee").value, "$66 per pet, non-refundable");
  }
});

test("missing pet facts stop the build instead of using a default", () => {
  for (const change of [
    (content) => { delete content.pets; },
    (content) => { delete content.pets.fees; },
    (content) => { content.pets.fees = content.pets.fees.filter((item) => item.id !== "pet-rent"); },
    (content) => { delete content.pets.fees[0].amounts; },
  ]) {
    const selected = illinoisFixture();
    change(selected.content);
    assert.throws(() => buildPetPolicy(selected), /missing|needs either amounts or text|must be a list/);
  }
});

test("a policy is required outside Illinois and refused inside it", () => {
  const other = fixture();
  assert.equal(buildPetPolicy(other).standard, null);
  delete other.content.pets.policy;
  assert.throws(() => buildPetPolicy(other), /no default policy for other states/);
  const illinois = illinoisFixture();
  illinois.content.pets.policy = fixture().content.pets.policy;
  assert.throws(() => buildPetPolicy(illinois), /must be left out in Illinois/);
});

test("a property that does not accept pets needs no pet fees", () => {
  const selected = fixture();
  selected.content.pets = { policy: { ...selected.content.pets.policy, accepted: false } };
  const policy = buildPetPolicy(selected);
  assert.equal(policy.accepted, false);
  assert.deepEqual(policy.feeLines, []);
});

test("city license text appears only when verified", () => {
  const selected = illinoisFixture();
  selected.content.pets.cityLicense = { verified: false, text: "A city license is required." };
  assert.throws(() => buildPetPolicy(selected), /verified text/);
  selected.content.pets.cityLicense.verified = true;
  assert.equal(buildPetPolicy(selected).cityLicense, "A city license is required.");
});

test("the standard policy passes the Illinois and Evanston rules", () => {
  const selected = illinoisFixture();
  const result = assertCityRulesPass(selected.config, [{ page: "/pet-policy", surface: "html", text: JSON.stringify(buildPetPolicy(selected)) }]);
  assert.deepEqual(result.rulesApplied, ["evanston-il-no-dog-breed-restrictions", "illinois-pet-policy"]);
});

test("Illinois rules catch restrictions, other limits and charges on assistance animals", () => {
  const { config } = illinoisFixture("Example City");
  for (const text of ["Breed restrictions apply.", "Dogs under 50 lbs only", "40 lb weight limit", "No pit bulls", "Rottweilers are not allowed", "aggressive breeds", "Two cats and two dogs", "Up to 3 pets per apartment", "One pet maximum", "Service animals must pay a pet deposit", "Pet rent applies to emotional support animals"]) {
    assert.ok(hits(config, text).includes("STD-2026-6"), text);
  }
  for (const text of ["We don't set breed or weight limits.", "No weight limits.", "Breed limits do not apply.", "Up to two pets per apartment."]) {
    assert.deepEqual(hits(config, text), [], text);
  }
});

test("the Evanston rule follows the address, not a setting", () => {
  const evanston = illinoisFixture("  EVANSTON ").config;
  for (const text of ["No breed restrictions", "breed-and-weight-rules", "restricted breeds", "no aggressive breeds", "breed policy", "excluding german shepherds"]) {
    assert.ok(hits(evanston, text).includes("STD-2026-5"), text);
  }
  assert.ok(!hits(illinoisFixture("Example City").config, "No breed restrictions").includes("STD-2026-5"));
  assert.deepEqual(hits(fixture().config, "Breed restrictions apply. No pit bulls."), []);
});

test("a missing city or state fails", () => {
  for (const field of ["locality", "region"]) {
    const { config } = illinoisFixture();
    config.nap[field] = " ";
    assert.throws(() => resolvePropertyLocation(config), new RegExp(`nap\\.${field}`));
  }
});

test("page scans read text, metadata and links but not photo descriptions", () => {
  const { config } = illinoisFixture();
  const page = (body, head = "") => evaluateCityRulesForSurfaces(config, extractReadableSurfacesFromHtml(`<html><head><title>T</title>${head}</head><body>${body}</body></html>`, "/x")).violations;
  assert.equal(page('<img alt="No pit bulls sign"><figcaption>Restricted breeds sign</figcaption>').length, 0);
  assert.ok(page("<p>Restricted <!-- -->breeds</p>").length > 0);
  assert.ok(page("", '<meta name="description" content="Breed restrictions apply">').length > 0);
  assert.ok(page('<a href="/breed-rules">Rules</a>').length > 0);
});
