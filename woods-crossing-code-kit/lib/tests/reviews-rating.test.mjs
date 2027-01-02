import assert from "node:assert/strict";
import test from "node:test";
import { reviewsConfigResponse, reviewsWarnings } from "../google-reviews/index.mjs";
import { propertyErrors } from "../property-checks.mjs";
import { resolveLegal } from "../legal/index.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

const rated = (rating) => ({ enabled: true, placeId: "fixture-place-id", mapsCid: "123456", ratingCheckedOn: TODAY, ...(rating === undefined ? {} : { ratingAtOnboarding: rating }) });
function shown(reviews) {
  const { config, content } = fixture();
  config.reviews = reviews;
  const facts = buildSiteFacts({ config, content, today: TODAY });
  return { page: Boolean(facts.paths.reviews), block: Boolean(facts.reviews), legal: resolveLegal({ config, content }).reviews, api: reviewsConfigResponse(reviews, "key").enabled, errors: propertyErrors({ config, content, launching: false, today: TODAY, registry: null }) };
}

test("Google reviews show only from a recorded rating of 4.0", () => {
  for (const rating of [4, 4.1, 5]) assert.deepEqual(shown(rated(rating)), { page: true, block: true, legal: true, api: true, errors: [] }, String(rating));
  for (const rating of [3.9, 0, undefined]) assert.deepEqual(shown(rated(rating)), { page: false, block: false, legal: false, api: false, errors: [] }, String(rating));
});

test("the owner is told why the reviews page is missing", () => {
  assert.match(reviewsWarnings(rated(3.9), TODAY).join(), /rating of 3\.9 is below 4\.0, so the reviews page is not shown/);
  assert.match(reviewsWarnings(rated(undefined), TODAY).join(), /no Google rating is recorded.*not shown/);
  assert.deepEqual(reviewsWarnings(rated(4), TODAY), []);
});

test("the recorded rating is checked again every quarter", () => {
  assert.deepEqual(reviewsWarnings({ ...rated(4.5), ratingCheckedOn: "2029-10-02" }, TODAY), []);
  assert.match(reviewsWarnings({ ...rated(4.5), ratingCheckedOn: "2029-10-01" }, TODAY).join(), /93 days old/);
});
