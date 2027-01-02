import assert from "node:assert/strict";
import { test } from "node:test";
import { MOTION_FEATURES } from "../motion/index.mjs";
import { propertyErrors, propertyWarnings } from "../property-checks.mjs";
import { reviewsConfigResponse } from "../google-reviews/index.mjs";
import { formatHours } from "../hours/index.mjs";
import { resolveApply } from "../leasing/index.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

/** What the launch check reports after `change` edits the fixture. */
function check(change = () => {}, { launching = true, registry } = {}) {
  const selected = fixture();
  change(selected);
  return propertyErrors({ ...selected, launching, today: TODAY, registry }).join("\n");
}
const facts = (change = () => {}) => {
  const selected = fixture();
  change(selected);
  return buildSiteFacts({ ...selected, today: TODAY });
};

test("the fixture can launch", () => assert.equal(check(), ""));

test("a launch needs these settings, and a draft may leave them open", () => {
  for (const [change, message] of [
    [({ config }) => { delete config.leasing.residentPortalUrl; }, /residentPortalUrl is required before launch/],
    [({ config }) => { config.legal.status = "draft"; }, /legal pages have the status "draft"/],
    [({ config }) => { config.legal.confirmationsResolved = false; }, /open \[CONFIRM\] items/],
    [({ config }) => { config.siteMode = "preview"; }, /preview/],
    [({ config }) => { delete config.analytics.gtmContainerId; }, /gtmContainerId is missing/],
    [({ content }) => { content.fees = null; }, /fee schedule is missing/],
  ]) {
    assert.match(check(change), message);
    assert.equal(check(change, { launching: false }), "");
  }
});

test("wrong values fail in a draft too", () => {
  for (const [change, message] of [
    [({ config }) => { config.leasing.residentPortalUrl = "example.com/portal"; }, /residentPortalUrl must be a full https address/],
    [({ config }) => { config.leasing.applyUrl = "http://example.com"; }, /applyUrl must be a full https address/],
    [({ config }) => { config.routing = { urlSet: "other" }; }, /urlSet must be/],
    [({ config }) => { config.motion = { sparkle: true }; }, /motion\.sparkle/],
    [({ config }) => { config.nap.hours[0].days.push("Monday"); }, /repeats Monday/],
    [({ config }) => { config.nap.hours[0].closes = "08:00"; }, /opens at or after it closes/],
    [({ config }) => { config.reviews = { enabled: true }; }, /placeId/],
    [({ config }) => { config.seo.sisterProperties = [{ name: "Sister" }]; }, /ownedHeadTerms/],
    [({ content }) => { delete content.travelFacts[0].source; }, /needs a source/],
    [({ content }) => { content.travelFacts[0].measuredOn = "2031-01-01"; }, /not in the future/],
    [({ content }) => { content.knowledge[0].travelFacts = ["nowhere"]; }, /travel fact nowhere/],
  ]) assert.match(check(change, { launching: false }), message);
});

test("a tracking ID that is a placeholder or belongs to a sister property stops the launch", () => {
  assert.match(check(({ config }) => { config.analytics.ga4MeasurementId = "G-XXXXXXXXXX"; }), /placeholder/);
  const { gtmContainerId } = fixture().config.analytics;
  assert.match(check(undefined, { registry: { properties: [{ propertySlug: "sister", gtmContainerId }] } }), /already belongs to sister/);
  assert.equal(check(undefined, { registry: { properties: [{ propertySlug: "example-property", gtmContainerId }] } }), "");
});

test("old travel times and a held article are warnings", () => {
  const warnings = propertyWarnings({ ...fixture(), today: TODAY }).join("\n");
  assert.match(warnings, /measured \d+ days ago/);
  assert.match(warnings, /Fixture post that must stay hidden/);
});

test("hours read naturally and come from one place", () => {
  assert.equal(formatHours([{ days: ["Monday", "Tuesday", "Wednesday"], opens: "09:30", closes: "17:00" }, { days: ["Saturday"], opens: "12:00", closes: "16:00" }]), "Monday to Wednesday, 9:30 AM to 5 PM; Saturday, 12 PM to 4 PM");
  const { officeHours, openingHours, legal } = facts();
  assert.equal(officeHours, "Monday to Friday, 9 AM to 5 PM");
  assert.equal(openingHours[0].opens, "09:00");
  assert.match(JSON.stringify(legal.pages.terms), /Monday to Friday, 9 AM to 5 PM/);
});

test("Apply goes to the home, then the property, then the waitlist", () => {
  const applyUrl = "https://apply.example.invalid", contactPath = "/contact-us";
  assert.equal(resolveApply({ unitUrl: "https://unit.example.invalid", applyUrl, contactPath }).kind, "unit");
  assert.equal(resolveApply({ applyUrl, contactPath }).href, applyUrl);
  assert.deepEqual(resolveApply({ applyUrl: null, contactPath }), { kind: "waitlist", href: contactPath, label: "Join the Waitlist", external: false });
});

test("optional parts stay off until the config turns them on", () => {
  const { motion, reviews, showMap } = facts();
  assert.deepEqual(motion, Object.fromEntries(MOTION_FEATURES.map((key) => [key, false])));
  assert.equal(reviews, null);
  assert.equal(showMap, false);
  assert.deepEqual(reviewsConfigResponse({ enabled: false }, "key"), { enabled: false, mapsKey: null });
  assert.deepEqual(reviewsConfigResponse({ enabled: true, ratingAtOnboarding: 4.5 }, undefined), { enabled: false, mapsKey: null });
  assert.deepEqual(reviewsConfigResponse({ enabled: true, ratingAtOnboarding: 4.5 }, "key"), { enabled: true, mapsKey: "key" });
});

test("a Cook County site cannot launch without its screening notice", () => {
  const at = (locality, region, countyName, notice) => ({ config }) => {
    Object.assign(config.nap, { locality, region });
    config.legal.countyName = countyName;
    if (notice) config.leasing.preFeeScreeningNotice = notice;
  };
  const message = /preFeeScreeningNotice must be on before launch/;
  for (const place of [["Evanston", "IL", "Cook"], ["Skokie", "Illinois", "Cook County"], ["Chicago", "IL", "Lake"], ["Evanston", "IL", undefined]]) assert.match(check(at(...place)), message, place.join());
  assert.match(check(at("Evanston", "IL", "Cook", { enabled: false })), message);
  assert.doesNotMatch(check(at("Evanston", "IL", "Cook", { enabled: true, body: "How we screen applicants." })), message);
  assert.doesNotMatch(check(at("Evanston", "IL", "Cook"), { launching: false }), message);
  for (const place of [["Highland Park", "IL", "Lake"], ["Evanston", "WY", "Uinta"], ["Cook City", "UT", "Cook"]]) assert.doesNotMatch(check(at(...place)), message, place.join());
});

test("the reviews page brings its Google wording into both legal pages", () => {
  const { paths, legal } = facts(({ config }) => { config.reviews = { enabled: true, placeId: "ChIJfixture0000", mapsCid: "123", ratingAtOnboarding: 4.5 }; });
  assert.equal(paths.reviews, "/reviews");
  for (const page of ["privacy", "terms"]) assert.match(JSON.stringify(legal.pages[page]), /maps\.google\.com\/help\/terms_maps/);
});

test("the footer names the owner and links only to pages that exist", () => {
  const { footer, paths } = facts();
  assert.match(footer.ownership, /own and manage/);
  assert.equal(footer.copyright, "© 2030 Highland Real Estate Partners LLC. All rights reserved.");
  assert.equal(footer.ownership, "Highland Partners is proud to own and manage this community.");
  const live = new Set(Object.values(paths));
  for (const { href } of footer.legalLinks) assert.ok(live.has(href.split("#")[0]), href);
});

test("city wording appears only for the city it belongs to", () => {
  const evanston = ({ config }) => { config.legal.jurisdictionDisclosures = { cookCountyEvanston: true }; };
  assert.match(check(evanston), /applies only to a property in Evanston/);
  assert.doesNotMatch(JSON.stringify(facts().legal), /Evanston|Cook County/);
  assert.match(JSON.stringify(facts((selected) => { evanston(selected); Object.assign(selected.config.nap, { locality: "Evanston", region: "IL" }); delete selected.content.pets.policy; }).legal), /Cook County/);
});

test("accessible features appear only when the property has confirmed them", () => {
  const building = (change) => facts(change).legal.pages.accessibility.sections.find(({ id }) => id === "building");
  const confirmed = building(({ content }) => { content.facts = { accessibleFeatures: ["Step-free front entrance"] }; });
  assert.deepEqual(confirmed.bullets, ["Step-free front entrance"]);
  assert.match(confirmed.afterBullets[0], /confirm what you need/);
  assert.equal(building(({ content }) => { delete content.facts?.accessibleFeatures; }), undefined);
});
