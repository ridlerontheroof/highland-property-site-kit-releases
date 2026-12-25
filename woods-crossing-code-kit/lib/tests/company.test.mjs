import assert from "node:assert/strict";
import test from "node:test";
import { COMPANY_LEGAL_NAME, COMPANY_NAME, companyNameErrors } from "../company/index.mjs";
import { buildFooter, copyrightLine, propertyYear } from "../footer/index.mjs";
import { buildLegalPages } from "../legal/index.mjs";
import { fixture } from "./fixtures.mjs";

test("the two names are exact", () => {
  assert.equal(COMPANY_NAME, "Highland Partners");
  assert.equal(COMPANY_LEGAL_NAME, "Highland Real Estate Partners LLC");
});

test("the ownership sentence can be left out, and the copyright cannot", () => {
  const { config } = fixture();
  config.footer = { ownershipStatement: false };
  const footer = buildFooter({ config, paths: { terms: "/terms" }, year: "2030" });
  assert.equal(footer.ownership, null);
  assert.equal(footer.copyright, "© 2030 Highland Real Estate Partners LLC. All rights reserved.");
});

test("the year follows the property's clock over New Year", () => {
  const moment = new Date("2030-01-01T02:00:00Z");
  assert.equal(propertyYear("America/Chicago", moment), "2029");
  assert.equal(propertyYear("Europe/London", moment), "2030");
  assert.match(copyrightLine(propertyYear("America/Denver", moment)), /© 2029 /);
});

test("the accessibility page uses the company's everyday name", () => {
  const { config, content } = fixture();
  const text = JSON.stringify(buildLegalPages({ config, content }).pages.accessibility);
  assert.match(text, /Highland Partners/);
  assert.doesNotMatch(text, /Highland Real Estate Partners(?! LLC)/);
});

test("guard: a wrong form of the legal name, or the legal name in page text, fails", () => {
  const page = (path, body) => ({ path, html: `<main>${body}</main>` });
  const errors = (pages, files) => companyNameErrors({ pages, files, legalPaths: ["/terms"] });
  assert.equal(errors([page("/", "Highland Partners"), page("/terms", "Highland Real Estate Partners LLC")]).length, 0);
  assert.match(errors([page("/terms", "Highland Real Estate Partners, LLC")])[0], /no comma/);
  assert.match(errors([], [["/llms.txt", "Highland Real Estate Partners"]])[0], /legal name wrongly/);
  assert.match(errors([page("/about", "Highland Real Estate Partners LLC")])[0], /write "Highland Partners"/);
});
