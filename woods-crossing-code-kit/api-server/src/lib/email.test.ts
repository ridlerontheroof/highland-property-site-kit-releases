import "../test/env";
import assert from "node:assert/strict";
import { it } from "node:test";

const { encodeDisplayName } = await import("./email");

it("leaves a plain name as it is", () => {
  assert.equal(encodeDisplayName("Ada O'Neil-Smith"), "Ada O'Neil-Smith");
});

it("keeps a name with address characters as one quoted name", () => {
  assert.equal(encodeDisplayName('Ada <x@evil.example>, "B"'), '"Ada <x@evil.example>, \\"B\\""');
  assert.equal(encodeDisplayName("J. Doe"), '"J. Doe"');
  assert.equal(encodeDisplayName("a\\"), '"a\\\\"');
});

it("removes line breaks and encodes other alphabets", () => {
  assert.equal(encodeDisplayName("Ada\r\nBcc: x"), '"AdaBcc: x"');
  assert.match(encodeDisplayName("Zoë"), /^=\?UTF-8\?B\?/);
});
