import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "../..");
const read = (name) => readFileSync(path.join(root, name), "utf8");
const timers = (source) => /\bsetInterval\b|node:timers|node-cron/.test(source);

test("apartments are refreshed by visits, never by a timer", () => {
  for (const name of ["api-server/src/routes/availability.ts", "api-server/src/lib/listKeeper.ts", "api-server/src/lib/appfolio.ts"]) assert.equal(timers(read(name)), false, name);
  assert.equal(timers("setInterval(warm, 270000)"), true, "guard");
  assert.match(read("api-server/src/runtime.ts"), /prepareAvailability\(/);
  assert.match(read("web/src/components/Layout.tsx"), /^ {2}useVisitRefresh\(\);$/m, "every page view asks for a due refresh");
  assert.match(read("web/src/lib/visitRefresh.ts"), /\/api\/availability\/refresh.*method: "POST"/);
});
