import "../test/env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateApexResponse } from "./apexRedirectCheck";

const TO = "https://www.example.invalid/fees?source=redirect-check";

test("the other spelling of the address must redirect with its query, from the site itself", () => {
  assert.equal(evaluateApexResponse(301, TO).healthy, true);
  assert.match(evaluateApexResponse(301, "https://www.example.invalid/fees").problem!, /query/);
  assert.match(evaluateApexResponse(301, TO, "Squarespace").problem!, /registrar/);
  assert.match(evaluateApexResponse(200, null).problem!, /HTTP 200/);
  assert.match(evaluateApexResponse(301, "https://other.invalid/fees?source=redirect-check").problem!, /other\.invalid/);
});
