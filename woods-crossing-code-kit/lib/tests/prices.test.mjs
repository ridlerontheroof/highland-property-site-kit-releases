import assert from "node:assert/strict";
import test from "node:test";
import { renderLiveSection } from "../ai-readable/live.mjs";
import { interimPriceErrors, interimPriceWarnings, priceFootnote, startingPrices, structuredPriceErrors } from "../prices/index.mjs";

const plans = [{ id: "one", beds: 1, baths: 1, sqft: 700 }];
const interim = { checkedOn: "2030-01-01", expiresOn: "2030-02-01", plans: { one: 1500 } };
const unit = (rent, availableOn = null) => ({ bedrooms: 1, bathrooms: 1, sqft: 700, rent, availableOn });
const list = (units, extra = {}) => ({ units, updatedAt: "2030-01-10T03:00:00Z", ...extra });
const price = (live, today = "2030-01-10") => startingPrices({ plans, live, interim, today, timeZone: "America/Chicago" });

test("the starting price is the lowest listed base rent, future move-in dates included", () => {
  const result = price(list([unit(1900), unit(1700, "2031-06-01"), unit(null)]));
  assert.deepEqual(result.plans.one, { amount: 1700, interim: false });
  assert.equal(result.checkedOn, "2030-01-09", "the date is the property's");
});

test("an interim price shows only before the first listing and until it expires", () => {
  assert.deepEqual(price(list([], { interimRetired: false })).plans.one, { amount: 1500, interim: true });
  assert.equal(price(list([], { interimRetired: false })).checkedOn, "2030-01-01");
  assert.equal(price(list([], { interimRetired: false }), "2030-02-02").plans.one, null, "expired");
  assert.equal(price(list([], { interimRetired: true })).plans.one, null, "retired");
  assert.equal(price(list([])).plans.one, null, "unknown state shows nothing");
  assert.equal(price(null).plans.one, null, "an unreadable list shows nothing");
  assert.equal(price(list([{ ...unit(1900), sqft: 900 }], { interimRetired: false })).plans.one, null, "any real listing retires it");
});

test("guard: a bad interim price is refused and an expired one is reported", () => {
  const content = { floorPlans: plans, interimPrices: interim };
  assert.deepEqual(interimPriceErrors(content, "2030-01-10"), []);
  for (const [change, expected] of [
    [{ expiresOn: undefined }, /needs checkedOn and expiresOn/],
    [{ expiresOn: "2029-12-01" }, /after checkedOn/],
    [{ checkedOn: "2030-01-20" }, /in the future/],
    [{ plans: { two: 5 } }, /does not exist/],
    [{ plans: { one: 0 } }, /above 0/],
    [{ plans: {} }, /at least one/],
  ]) assert.match(interimPriceErrors({ floorPlans: plans, interimPrices: { ...interim, ...change } }, "2030-01-10").join("; "), expected);
  assert.match(interimPriceWarnings(content, "2030-03-01")[0], /expired/);
});

test("guard: any rent, price or Offer in structured data fails the build", () => {
  const page = (data) => [{ path: "/x", html: `<script type="application/ld+json">${JSON.stringify(data)}</script>` }];
  assert.deepEqual(structuredPriceErrors(page([{ "@type": "FloorPlan", numberOfBedrooms: 1 }])), []);
  for (const data of [{ "@type": "Offer" }, { offers: {} }, { priceRange: "$$" }, { a: [{ rent: 5 }] }, { "@type": ["AggregateOffer"] }, { lowPrice: 1 }]) {
    assert.ok(structuredPriceErrors(page(data)).length, JSON.stringify(data));
  }
  assert.match(structuredPriceErrors([{ path: "/x", html: '<script type="application/ld+json">{</script>' }])[0], /cannot be read/);
});

test("each rent in the live text files has an asterisk and there is one footnote", () => {
  const text = renderLiveSection(list([{ unit: "1", ...unit(1700) }, { unit: "2", ...unit(1800) }]), { origin: "https://x.invalid", contactPath: "/c", unitsPath: "/u", timezone: "America/Chicago" });
  assert.equal(text.match(/\$1,[78]00\* per month/g).length, 2);
  assert.equal(text.match(/\*Prices checked on January 9, 2030/g).length, 1);
  assert.equal(priceFootnote("2030-01-01", "America/Chicago"), "*Prices checked on January 1, 2030");
});
