import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/** First safe version of each package that had a known security problem in an earlier kit, by major version. */
const SAFE = {
  "body-parser": { 2: "2.4.0" }, "ip-address": { 10: "10.7.4" },
  nodemailer: { 9: "10.1.4", 10: "10.1.4" }, "proxy-addr": { 2: "2.0.8" }, qs: { 6: "6.16.1" }, semver: { 6: "6.3.2" },
  "source-map-js": { 1: "1.2.2" }, vite: { 7: "7.3.8" }, ws: { 8: "8.23.0" }, zod: { 3: "4.6.6", 4: "4.6.6" },
};
const number = (version) => version.split(".").map(Number).reduce((total, part) => total * 10_000 + part, 0);

test("the lockfile holds no version with a known security problem", () => {
  const lockfile = readFileSync(new URL("../../pnpm-lock.yaml", import.meta.url), "utf8");
  const locked = [...lockfile.split("\nsnapshots:")[0].matchAll(/^ {2}'?((?:@[^/\s]+\/)?[^@'\s]+)@(\d+\.\d+\.\d+)[^:]*:$/gm)];
  assert.ok(locked.length > 100, "the lockfile could not be read");
  const old = locked.filter(([, name, version]) => { const safe = SAFE[name]?.[version.split(".")[0]]; return safe && number(version) < number(safe); });
  assert.deepEqual(old.map(([, name, version]) => `${name}@${version}`), []);
});
