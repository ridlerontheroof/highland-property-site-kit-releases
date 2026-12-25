import assert from "node:assert/strict";
import test from "node:test";
import { htmlToMarkdown } from "../../web/scripts/html-to-markdown.mjs";
import { accessibleNameErrors, changeableAddressErrors, pageMetadataErrors } from "../page-guards/index.mjs";

const page = (head, body = "") => [{ path: "/x", html: `<html><head>${head}</head><body>${body}</body></html>` }];
const HEAD = '<meta property="og:site_name" content="S"><meta property="og:image" content="https://x.invalid/a.jpg"><script type="application/ld+json">{}</script>';

test("guard: a page without a site name, share image or structured data is named", () => {
  assert.deepEqual(pageMetadataErrors(page(HEAD)), []);
  assert.deepEqual(pageMetadataErrors(page("")), ["/x has no site name", "/x has no share image", "/x has no structured data"]);
});

test("guard: an accessible name must contain the visible label", () => {
  assert.deepEqual(accessibleNameErrors(page("", '<a href="/a" aria-label="Apply Online for 101">Apply Online<span class="sr-only"> (new tab)</span></a><button aria-label="Close"><svg></svg></button>')), []);
  assert.match(accessibleNameErrors(page("", '<a href="/a" aria-label="Lease application">Apply Online</a>'))[0], /shows "apply online"/);
});

test("guard: no year, price or offer in a page address", () => {
  assert.deepEqual(changeableAddressErrors(["/floorplans/one-bedroom", "/blog/moving-in-winter", "/knowledge/pets-101"]), []);
  for (const path of ["/blog/market-2027", "/floorplans/from-1500", "/blog/2-free-months", "/blog/one-month-special", "/x/$99"]) assert.equal(changeableAddressErrors([path]).length, 1, path);
});

test("columns stay apart in the Markdown copy", () => {
  const text = htmlToMarkdown('<div><span>Parking</span><span>$55</span></div><table><thead><tr><th>Charge</th><th>Amount</th></tr></thead><tbody><tr><th scope="row">Pet fee</th><td>$66</td></tr></tbody></table>');
  assert.match(text, /Parking \$55/);
  assert.match(text, /\| Pet fee \| \$66 \|/);
});
