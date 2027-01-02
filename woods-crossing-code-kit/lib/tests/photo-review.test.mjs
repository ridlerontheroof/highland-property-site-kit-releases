import assert from "node:assert/strict";
import test from "node:test";
import { photoReviewErrors, photoReviewWarnings } from "../photo-review/index.mjs";
import { INTERNAL_KEYS, internalRecordErrors, publicContent } from "../publishing/public-content.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

const review = { reviewedBy: "Owner", reviewedOn: "2030-01-01", result: "clear" };
const photo = (src, facesAndPlates) => ({ src, ...(facesAndPlates ? { facesAndPlates } : {}) });
const content = (gallery, photoReviewRequired) => ({ gallery, ...(photoReviewRequired === undefined ? {} : { photoReviewRequired }) });

test("a photo without a review is a warning until the site turns the requirement on", () => {
  const gallery = [photo("/a.jpg", review), photo("/b.jpg")];
  assert.deepEqual(photoReviewErrors(content(gallery), "2030-01-02"), []);
  assert.match(photoReviewWarnings(content(gallery)).join(), /1 of 2 photos.*\/b\.jpg/);
  assert.match(photoReviewErrors(content(gallery, true), "2030-01-02").join(), /\/b\.jpg/);
  assert.deepEqual(photoReviewErrors(content([gallery[0]], true), "2030-01-02"), []);
  assert.deepEqual(photoReviewWarnings(content([gallery[0]])), []);
});

test("guard: an incomplete review does not count", () => {
  for (const change of [{ reviewedBy: "" }, { reviewedOn: "2030-02-01" }, { reviewedOn: "January" }, { result: "not sure" }]) {
    assert.equal(photoReviewErrors(content([photo("/a.jpg", { ...review, ...change })], true), "2030-01-02").length, 1, JSON.stringify(change));
  }
});

test("who approved or reviewed something, and why, stays out of the public files", () => {
  const { config, content } = fixture();
  content.fees.bypasses = [{ fee: "parking", words: "private words" }];
  const sent = JSON.stringify([publicContent(content), publicContent(buildSiteFacts({ config, content, today: TODAY }))]);
  for (const key of INTERNAL_KEYS) assert.ok(!sent.includes(`"${key}"`), key);
  assert.ok(!/private words|Fictional [Oo]wner/.test(sent));
  const kept = publicContent(content);
  assert.equal(kept.fees.confirmedOn, content.fees.confirmedOn);
  assert.deepEqual(kept.travelFacts, content.travelFacts, "a travel time shows its source");
  assert.equal(content.gallery[0].facesAndPlates.result, "clear", "the record itself is not changed");
});

test("guard: a public file with an approval record is found", () => {
  assert.match(internalRecordErrors([["/a.js", 'x={id:"parking",approvedBy:"Someone"}']]).join(), /^\/a\.js .*approvedBy/);
  assert.deepEqual(internalRecordErrors([["/a.js", "approvedBy is a word here"]]), []);
});
