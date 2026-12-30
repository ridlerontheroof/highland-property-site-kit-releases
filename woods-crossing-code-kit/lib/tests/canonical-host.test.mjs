import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalRedirect } from "../../web/server/canonical-host.mjs";

const WWW = "https://www.example-property.invalid", APEX = "https://example-property.invalid";
const ask = (origin, hostname, url = "/fees?source=A&gclid=b%2Fc&utm_source=x", host = hostname) => canonicalRedirect({ origin, hostname, host, url });

test("the other spelling of the address moves to the main one with its whole query", () => {
  assert.equal(ask(WWW, "example-property.invalid"), `${WWW}/fees?source=A&gclid=b%2Fc&utm_source=x`);
  assert.equal(ask(APEX, "www.example-property.invalid"), `${APEX}/fees?source=A&gclid=b%2Fc&utm_source=x`);
  assert.equal(ask(WWW, "EXAMPLE-property.invalid.", "/"), `${WWW}/`);
});

test("the main address, test addresses and unknown hosts stay where they are", () => {
  for (const host of ["www.example-property.invalid", "example.replit.app", "127.0.0.1", "", undefined, "evil.invalid"]) assert.equal(ask(WWW, host), null, String(host));
});

test("a proxy that reports both addresses never causes a loop", () => {
  assert.equal(ask(WWW, "example-property.invalid", "/", "www.example-property.invalid:443"), null);
  assert.equal(ask(WWW, "example-property.invalid", "/", "10.0.0.5:3000"), `${WWW}/`);
});

test("the address in the request cannot send a visitor to another site", () => {
  for (const url of ["//evil.invalid/a?b=1", "https://evil.invalid/a?b=1", "/\\evil.invalid", "@evil.invalid"]) assert.equal(new URL(ask(WWW, "example-property.invalid", url)).origin, WWW, url);
});
