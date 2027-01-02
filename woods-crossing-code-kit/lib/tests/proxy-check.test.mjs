import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FALSE_ADDRESS, proxyCheckErrors, proxyCheckHandler } from "../proxy-check.mjs";

const KEY = "k".repeat(40);
function ask(headers) {
  process.env.WEB_SERVER_KEY = KEY;
  let body = null, passed = false;
  proxyCheckHandler({ headers, ip: "203.0.113.9", ips: [], hostname: "example.invalid" }, { set() {}, json(value) { body = value; } }, () => { passed = true; });
  delete process.env.WEB_SERVER_KEY;
  return { body, passed };
}

test("the server describes a request only to someone who has the key", () => {
  assert.deepEqual(ask({ host: "x" }), { body: null, passed: true });
  assert.deepEqual(ask({ "x-web-server-key": "wrong" }), { body: null, passed: true });
  assert.equal(ask({ "x-web-server-key": KEY }).body.address, "203.0.113.9");
});

test("a proxy address, a believed false address and a wrong name are each found", () => {
  const good = { name: "Website", sentTo: "www.example.invalid", address: "203.0.113.9", hostname: "www.example.invalid" };
  assert.deepEqual(proxyCheckErrors([good, { ...good, address: "::ffff:203.0.113.9" }, { ...good, address: "2001:db8::1" }]), []);
  for (const address of ["127.0.0.1", "10.1.2.3", "::ffff:172.20.0.1", "100.64.0.1", "::1", "fd00::1", undefined]) assert.match(proxyCheckErrors([{ ...good, address }]).join(), /the proxy's/, String(address));
  assert.match(proxyCheckErrors([{ ...good, address: FALSE_ADDRESS }]).join(), /made up/);
  assert.match(proxyCheckErrors([{ ...good, hostname: "internal" }]).join(), /sees internal/);
});

test("guard: the web server answers it before it moves the other spelling", () => {
  const server = readFileSync(new URL("../../web/server/index.mjs", import.meta.url), "utf8");
  assert.ok(server.indexOf("proxyCheckHandler)") > 0 && server.indexOf("proxyCheckHandler)") < server.indexOf("canonicalRedirect({"));
});
