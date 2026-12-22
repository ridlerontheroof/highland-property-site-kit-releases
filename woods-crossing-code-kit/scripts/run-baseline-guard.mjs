import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const id = process.argv[2];
const fixture = JSON.parse(readFileSync(resolve(root, "fixtures/baseline-contracts.json"), "utf8"));
const requirements = fixture.requirements[id];
if (!requirements) throw new Error(`No deterministic fixture for baseline guard: ${id}`);

if (process.env.KIT_GUARD_MODE === "online") {
  const site = process.env.SITE_URL;
  if (!site) throw new Error("SITE_URL is required when KIT_GUARD_MODE=online");
  const run = (script, argument) => execFileSync(process.execPath, [resolve(root, script), argument], { cwd: root, stdio: "inherit" });
  // Three need a call of their own. The acceptance check covers every page, redirect and missing address.
  if (["leads.bot-guard", "appfolio.feed-health", "ops.postpublish-watch"].includes(id)) run("scripts/online-contract.mjs", id);
  else run("scripts/check-acceptance.mjs", site);
  process.stdout.write(`baseline guard passed online: ${id}\n`);
} else {
  let assertions = 0;
  execFileSync(process.execPath, ["--import", "tsx", resolve(root, "scripts/behavioral-baseline.mjs"), id], { cwd: root, stdio: "inherit" });
  for (const requirement of requirements) {
    const sourcePath = resolve(root, requirement.path);
    if (!existsSync(sourcePath)) throw new Error(`${id}: required implementation missing: ${requirement.path}`);
    const source = readFileSync(sourcePath, "utf8");
    for (const expression of requirement.patterns) {
      assertions += 1;
      if (!new RegExp(expression, "i").test(source)) {
        throw new Error(`${id}: ${requirement.path} does not satisfy required assertion /${expression}/i`);
      }
    }
  }
  process.stdout.write(`baseline guard passed offline implementation assertions: ${id} (${assertions})\n`);
}
