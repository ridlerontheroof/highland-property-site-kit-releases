import assert from "node:assert/strict";
import test from "node:test";
import { apartmentAnswer, apartmentFromPath, apartmentPath } from "../live-pages.mjs";

const paths = { unitsPath: "/available-units", floorPlansPath: "/floorplans" };

test("an unlisted apartment moves for now, to the units page or the floor plans", () => {
  assert.deepEqual(apartmentAnswer({ state: "not-listed", anyOpen: true }, paths), { status: 302, location: "/available-units" });
  assert.deepEqual(apartmentAnswer({ state: "not-listed", anyOpen: false }, paths), { status: 302, location: "/floorplans" });
  assert.deepEqual(apartmentAnswer({ state: "listed" }, paths), { status: 200 });
});

test("guard: a number that does not exist is 404, and an unreadable list never redirects", () => {
  assert.deepEqual(apartmentAnswer({ state: "unknown" }, paths), { status: 404 });
  for (const state of [{ state: "unavailable" }, null, {}]) assert.deepEqual(apartmentAnswer(state, paths), { status: 503 });
});

test("only an address directly under the units page names an apartment", () => {
  assert.equal(apartmentFromPath("/available-units/101", "/available-units"), "101");
  assert.equal(apartmentFromPath(decodeURIComponent(new URL(apartmentPath("/available-units", "Unit H-1"), "https://x.invalid").pathname), "/available-units"), "Unit H-1");
  for (const path of ["/available-units", "/available-units/", "/available-units/a/b", "/available-units/index.md", "/fees/101"]) assert.equal(apartmentFromPath(path, "/available-units"), null, path);
});
