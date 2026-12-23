// Builds the fictional fixture at an Evanston, Illinois address. The standard
// pet policy must reach every file, and copy that breaks the city or state rule,
// or a missing fee, must stop the build.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { ILLINOIS_PET_POLICY } from "../lib/pets/index.mjs";
import { illinoisFixture } from "../lib/tests/fixtures.mjs";
import { publicDir, root } from "./lib-selected-property.mjs";

const generated = ["web/src/data/generated.ts", "web/src/data/selected-property.json"].map((file) => resolve(root, file));
const originals = await Promise.all(generated.map((file) => readFile(file)));
const temp = await mkdtemp(resolve(tmpdir(), "kit-illinois-"));
async function run(script, change = () => {}, args = []) {
  const { config, content } = illinoisFixture();
  change(content);
  const configPath = resolve(temp, "property-config.json");
  const environment = await readFile(resolve(root, "config/release-environment-manifest.json"));
  await writeFile(configPath, JSON.stringify(config));
  await writeFile(resolve(temp, config.contentManifestPath), JSON.stringify(content));
  await writeFile(resolve(temp, config.environmentManifestPath), environment);
  const result = spawnSync(process.execPath, [resolve(root, "scripts", script), ...args], { cwd: root, encoding: "utf8", env: { ...process.env, PROPERTY_CONFIG_PATH: configPath } });
  return { ok: result.status === 0, output: `${result.stdout}${result.stderr}` };
}

try {
  const built = await run("build-selected-web.mjs");
  assert.ok(built.ok, built.output);
  assert.match(built.output, /evanston-il-no-dog-breed-restrictions, illinois-pet-policy/);
  for (const file of ["pet-policy/index.html", "pet-policy.md", "llms.txt", "llms-full.txt", "AGENTS.md"]) {
    assert.ok((await readFile(resolve(publicDir, file), "utf8")).includes(ILLINOIS_PET_POLICY.headline), file);
  }
  assert.match(await readFile(resolve(publicDir, "index.html"), "utf8"), /"petsAllowed":true/);

  const banned = await run("build-selected-web.mjs", (content) => { content.faqs.push({ question: "Are there breed rules?", answer: "Pit bulls are not allowed." }); });
  assert.equal(banned.ok, false);
  assert.match(banned.output, /\/faqs\/index\.html .*STD-2026-5/);

  for (const [key, message] of [["fees", /fee schedule is missing/], ["pets", /pet facts are missing/]]) {
    const missing = await run("validate-config.mjs", (content) => { content[key] = null; }, [resolve(temp, "property-config.json"), "--phase", "prelaunch"]);
    assert.equal(missing.ok, false);
    assert.match(missing.output, message);
    const draft = await run("validate-config.mjs", (content) => { content[key] = null; }, [resolve(temp, "property-config.json")]);
    assert.ok(draft.ok, draft.output);
  }
  const notice = await run("validate-config.mjs", () => {}, [resolve(temp, "property-config.json"), "--phase", "prelaunch"]);
  assert.match(notice.output, /preFeeScreeningNotice must be on before launch/);
  process.stdout.write("Illinois build passed: standard pet policy published; rule-breaking copy, missing fees and a missing screening notice stop the build\n");
} finally {
  await Promise.all(generated.map((file, index) => writeFile(file, originals[index])));
  await rm(temp, { recursive: true, force: true });
}
