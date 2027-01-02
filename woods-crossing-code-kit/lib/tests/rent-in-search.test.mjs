import assert from "node:assert/strict";
import test from "node:test";
import { quotesRent, rentInSearchErrors } from "../prices/index.mjs";

test("a quoted rent is told apart from a fee", () => {
  for (const text of ["Rent starts at $1,895.", "One bedrooms from $1,895", "Starting at $2,400 a month", "$1,895/mo", "Base rent: $950", "$2,100 per month for a two bedroom", "Rents run $1,900 to $2,400"]) assert.ok(quotesRent(text), text);
  for (const text of ["Monthly pet rent: $35 per pet.", "Application fee: $50 per applicant.", "Security deposit: $1,000.", "Parking from $125 per month", "Plus a $100 monthly utility fee.", "See current rent and move-in dates.", "No security deposit ($0)", "Pet rent is $600 a year"]) assert.ok(!quotesRent(text), text);
});

const page = (head) => [{ path: "/a", html: `<head>${head}</head>` }];
test("guard: no rent in a description, a preview or structured data", () => {
  assert.deepEqual(rentInSearchErrors(page('<title>Homes</title><meta name="description" content="Apartments with a $50 application fee">')), []);
  for (const head of [
    "<title>Homes from $1,895</title>",
    '<meta name="description" content="Rent from $1,895">',
    '<meta property="og:description" content="Rent from $1,895">',
    '<meta name="twitter:title" content="Starting at $1,895 a month">',
    '<script type="application/ld+json">{"@type":"Answer","text":"Rent starts at $1,895."}</script>',
  ]) assert.match(rentInSearchErrors(page(head)).join(), /^\/a quotes a rent in /, head);
});
