import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { addReviewsCsp } from "../google-reviews/index.mjs";
import { testFileErrors } from "../release-guards/test-files.mjs";
import { visibleIdErrors } from "../release-guards/visible-ids.mjs";
import { keywordSplitErrors } from "../seo/keyword-split.mjs";
import { directTagErrors } from "../tracking/index.mjs";
import { fixture } from "./fixtures.mjs";

const ids = (body, options) => visibleIdErrors({ config: fixture().config, pages: [{ path: "/x", html: `<html><body>${body}</body></html>` }], ...options });

test("no ID, setting name or unfilled token may be readable on a page", () => {
  for (const text of ["GTM-FXTRKT7", "G-FXTRKT7Q2W", "AW-123456789", "my-site.replit.app", "Set APPFOLIO_CLIENT_ID", "DATABASE_URL", "{{phone}}", "[CONFIRM county]", "example-database"]) {
    assert.equal(ids(`<p>Call ${text} now</p>`).length, 1, text);
  }
});

test("the same IDs in scripts, links and hidden tags are fine", () => {
  assert.deepEqual(ids('<script>"GTM-FXTRKT7"</script><noscript>GTM-FXTRKT7</noscript><a href="https://example-database.appfolio.com">Apply</a>'), []);
  assert.deepEqual(ids("<p>[CONFIRM county]</p>", { allowConfirm: true }), []);
});

test("a sister property keeps its own search terms", () => {
  const pages = [{ path: "/x", html: '<html><head><title>Example City Apartments</title><meta name="description" content="Homes"></head><body><h1>Homes</h1><p>example city apartments</p></body></html>' }];
  const split = (term) => keywordSplitErrors({ pages, sisterProperties: [{ name: "Sister", ownedHeadTerms: [term] }] });
  assert.equal(split("example city apartments").length, 1);
  assert.deepEqual(split("city apartment"), []);
  assert.deepEqual(keywordSplitErrors({ pages }), []);
});

test("kit test material cannot reach a real property's site", async () => {
  const publicDir = await mkdtemp(path.join(tmpdir(), "kit-test-files-"));
  try {
    const { config, content } = fixture();
    assert.deepEqual(await testFileErrors({ config, content, publicDir }), []);
    config.identity.canonicalOrigin = "https://www.example.com";
    const errors = (await testFileErrors({ config, content, publicDir })).join("\n");
    assert.match(errors, /sample image/);
    assert.match(errors, /"fixture"/);
    await writeFile(path.join(publicDir, "a.js"), "/* WORKSHOP-FIXTURE */");
    assert.match((await testFileErrors({ config, content, publicDir })).join("\n"), /a\.js is marked as a workshop test file/);
  } finally {
    await rm(publicDir, { recursive: true, force: true });
  }
});

test("a tag outside Google Tag Manager is refused", () => {
  assert.equal(directTagErrors([["/a.js", "gtag('config', 'G-1')"], ["/b.html", "https://www.googletagmanager.com/gtag/js?id=1"], ["/c.html", "googletagmanager.com/gtm.js"]]).length, 2);
});

test("the reviews page policy adds Google and keeps the rest", () => {
  const policy = addReviewsCsp("default-src 'self'; script-src 'self' 'nonce-x'; object-src 'none'");
  assert.match(policy, /script-src 'self' 'nonce-x' https:\/\/maps\.googleapis\.com/);
  assert.match(policy, /connect-src 'self' https:\/\/places\.googleapis\.com/);
  assert.match(policy, /object-src 'none'/);
});
