import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLegalPages } from "../legal/index.mjs";
import { fixture } from "./fixtures.mjs";

/** All the text of each page, after `change` edits the fixture. */
function text(change = () => {}) {
  const selected = fixture();
  change(selected);
  const { pages } = buildLegalPages(selected);
  return Object.fromEntries(Object.entries(pages).map(([key, page]) => [key, page.sections.flatMap(({ heading, body, bullets = [], afterBullets = [] }) => [heading, ...body, ...bullets, ...afterBullets]).join("\n")]));
}
const place = (locality, region, countyName) => ({ config }) => {
  Object.assign(config.nap, { locality, region });
  config.legal.countyName = countyName;
};

test("privacy and terms name the company that owns and manages every property", () => {
  const { privacy, terms } = text();
  assert.match(privacy, /This Privacy Policy of Highland Real Estate Partners LLC/);
  assert.match(terms, /operated by Highland Real Estate Partners LLC .* which owns and manages Example Property Apartments/);
  assert.doesNotMatch(privacy + terms, /Highland Partners|undefined|null|\[CONFIRM/);
});

test("Illinois law is cited only in Illinois", () => {
  const illinois = text(place("Example City", "IL", "Example")).terms, arizona = text(place("Phoenix", "AZ", "Maricopa County")).terms;
  assert.match(illinois, /first page of your lease.* as Illinois law requires/);
  assert.match(illinois, /source of income/);
  assert.doesNotMatch(illinois, /covered criminal history/);
  assert.match(text(place("Chicago", "IL", "Cook")).terms, /covered criminal history/);
  assert.doesNotMatch(arizona, /Illinois|first page of your lease|source of income|criminal history/);
  assert.match(arizona, /race, color, religion, sex, disability, familial status, national origin, or any other characteristic protected by federal, Arizona or Phoenix law/);
});

test("the county name is complete however it was entered", () => {
  for (const county of ["Maricopa", "Maricopa County"]) assert.match(text(place("Phoenix", "AZ", county)).terms, /courts for Maricopa County, Arizona/);
});

test("Google Ads and web fonts are disclosed only when the site uses them", () => {
  assert.doesNotMatch(text().privacy, /Google Ads|Adobe/);
  const { privacy, terms } = text(({ config }) => { config.legal.features = { googleAdsEnabled: true, typographyVendor: "Adobe Fonts" }; });
  assert.match(privacy, /Except for the Google Ads measurement described below/);
  assert.match(privacy, /coded form \(a "hash"\)/);
  assert.match(privacy, /Adobe says it doesn't set cookies/);
  assert.match(terms, /Adobe Fonts for typography/);
});

test("the accessibility page says how to ask for help", () => {
  const { accessibility } = text();
  assert.match(accessibility, /reasonable accommodation or modification/);
  assert.match(accessibility, /555-0100/);
});

test("the privacy page says that form messages are screened for spam", () => {
  assert.match(text().privacy, /We screen messages sent through our forms for spam\./);
});
