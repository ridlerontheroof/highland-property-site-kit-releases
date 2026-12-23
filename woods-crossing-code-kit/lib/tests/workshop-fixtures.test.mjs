import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  WORKSHOP_FIXTURE_MARKER,
  assertCopyAllowed,
  checkNoWorkshopFixtures,
  checkReleasePayload,
  copyPropertyFilesSafely,
} from "../workshop-fixtures/index.mjs";

const emptyManifest = { fixtures: [] };

test("STD-2026-8 release gate blocks marked files and reviews data files and passes clean files", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kit-wf-"));
  try {
    fs.writeFileSync(path.join(tmp, "clean.ts"), "export const ok = true;\n");
    const clean = checkReleasePayload({ payloadDir: tmp, manifest: emptyManifest });
    assert.equal(clean.ok, true);

    fs.writeFileSync(path.join(tmp, "fake.ts"), `// ${WORKSHOP_FIXTURE_MARKER}\nexport const x = 1;\n`);
    fs.writeFileSync(path.join(tmp, "reviews.ts"), "export const reviews = [];\n");
    assert.throws(
      () => checkReleasePayload({ payloadDir: tmp, manifest: emptyManifest }),
      (err) => err && Array.isArray(err.violations) && err.violations.length === 2,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("STD-2026-8 copy gate and checkNoWorkshopFixtures fail closed on markers and pass clean sites", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kit-wf-copy-"));
  try {
    const cleanSrc = path.join(tmp, "clean-src");
    const badSrc = path.join(tmp, "bad-src");
    const dest = path.join(tmp, "dest");
    fs.mkdirSync(cleanSrc);
    fs.mkdirSync(badSrc);
    fs.writeFileSync(path.join(cleanSrc, "ok.json"), JSON.stringify({ ok: true }));
    fs.writeFileSync(path.join(badSrc, "bad.json"), JSON.stringify({ __workshopFixture: true }));
    assert.throws(
      () => assertCopyAllowed({ sourceRoot: badSrc, manifest: emptyManifest }),
      /quarantined|refused/i,
    );
    const copied = copyPropertyFilesSafely({ sourceRoot: cleanSrc, targetRoot: dest, manifest: emptyManifest });
    assert.ok(copied.copiedCount >= 1);
    assert.equal(checkNoWorkshopFixtures({ sourceDir: dest }).ok, true);
    assert.throws(() => checkNoWorkshopFixtures({ sourceDir: badSrc }), /check:no-workshop-fixtures failed/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
