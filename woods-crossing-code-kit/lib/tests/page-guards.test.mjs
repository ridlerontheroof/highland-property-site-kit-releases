import assert from "node:assert/strict";
import test from "node:test";
import { htmlToMarkdown } from "../../web/scripts/html-to-markdown.mjs";
import { accessibleNameErrors, changeableAddressErrors, leftoverErrors, pageMetadataErrors } from "../page-guards/index.mjs";
import { shareImageErrors } from "../seo/share-image.mjs";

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

test("guard: leftover placeholder and draft classes, styles and markers fail", () => {
  const clean = page("<title>Fees</title>", '<input class="placeholder:text-muted-foreground" placeholder="Name"><p class="skeleton">Draft horses are welcome.</p>');
  assert.deepEqual(leftoverErrors({ pages: clean, files: [["/llms.txt", "Fees"]], styles: [["/a.css", ".placeholder\\:text-muted::placeholder{color:red}.skeleton{}"]] }), []);
  for (const body of ['<div class="placeholder">x</div>', '<div class="draft-banner">x</div>', "<div data-placeholder>x</div>", "<p>Rent TBD</p>", "<p>Lorem ipsum dolor</p>", '<img alt="TODO" src="a">', "<!-- TODO photo -->"]) {
    assert.ok(leftoverErrors({ pages: page("", body) }).length, body);
  }
  assert.match(leftoverErrors({ files: [["/llms.txt", "Deposit: TBD"]] })[0], /llms\.txt/);
  assert.match(leftoverErrors({ styles: [["/a.css", "main .todo-note{outline:1px dashed}"]] })[0], /todo-note/);
});

test("guard: a launch is refused when the share image is an SVG, missing or the sample", () => {
  const config = (shareImage, origin = "https://www.real.example") => ({ seo: { shareImage }, identity: { canonicalOrigin: origin } });
  const content = { gallery: [{ src: "/images/a.svg" }], floorPlans: [] };
  assert.deepEqual(shareImageErrors({ config: config("/images/share.jpg"), content }), []);
  assert.match(shareImageErrors({ config: config(undefined), content })[0], /SVG/);
  assert.match(shareImageErrors({ config: config("https://x.example/a.SVG?v=2"), content })[0], /SVG/);
  assert.match(shareImageErrors({ config: config(undefined), content: { gallery: [], floorPlans: [] } })[0], /needs a share image/);
  assert.match(shareImageErrors({ config: config("/images/example-share.png"), content })[0], /kit's sample/);
});
