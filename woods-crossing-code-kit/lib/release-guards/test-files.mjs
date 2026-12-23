/**
 * Workshop test material must never reach a property's site (STD-2026-8).
 * Fictional properties use an `.invalid` address, which can never go live, so
 * only they may use the kit's sample images.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { listSourceFiles } from "./source-files.mjs";
import { TEST_FILE_HASHES } from "./test-file-list.mjs";

const MARKERS = ["WORKSHOP-FIXTURE", "__workshopFixture"].map((marker) => Buffer.from(marker));
export const SAMPLE_IMAGES = Object.freeze(["/images/example.svg", "/images/example-floor-plan.svg"]);

/** The files that must name the markers: the two guards and their tests. */
const NAMES_MARKERS = new Set([
  "lib/release-guards/test-files.mjs", "lib/tests/finished-pages.test.mjs",
  "lib/workshop-fixtures/index.mjs", "lib/tests/workshop-fixtures.test.mjs",
]);
/** Code for the optional Google reviews page. Neither file holds a review. */
const REVIEW_CODE = new Set(["api-server/src/routes/reviews.ts", "web/src/pages/Reviews.tsx"]);
const REVIEW_DATA = /(?:^|\/)(?:(?:data|content|fixtures)\/[^/]*(?:review|testimonial)[^/]*|(?:reviews|testimonials))\.(?:[cm]?[jt]sx?|json|csv)$/i;

const isTestFile = (bytes) => MARKERS.some((marker) => bytes.includes(marker)) || TEST_FILE_HASHES.has(createHash("sha256").update(bytes).digest("hex").slice(0, 12));

export const isFictional = (config) => new URL(config.identity.canonicalOrigin).hostname.endsWith(".invalid");

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));
}

export async function testFileErrors({ config, content, publicDir }) {
  const errors = [], fictional = isFictional(config);
  if (!fictional) {
    const used = [...content.gallery.map((image) => image.src), ...content.floorPlans.map((plan) => plan.image)];
    for (const image of SAMPLE_IMAGES) if (used.includes(image)) errors.push(`content uses the kit sample image ${image}`);
    if (/\bfixture\b/i.test(JSON.stringify(content))) errors.push("content still has kit test copy (the word \"fixture\")");
  }
  for (const file of await listFiles(publicDir)) {
    const name = `/${path.relative(publicDir, file).split(path.sep).join("/")}`, bytes = await readFile(file);
    if (isTestFile(bytes)) errors.push(`${name} is a workshop test file`);
    if (!fictional && SAMPLE_IMAGES.includes(name)) errors.push(`${name} is a kit sample image`);
  }
  return errors;
}

/** Test files anywhere in a project's own files, before they can reach a build. */
export async function sourceTestFileErrors(root) {
  const errors = [];
  for (const name of await listSourceFiles(root)) {
    if (!NAMES_MARKERS.has(name) && isTestFile(await readFile(path.join(root, name)))) errors.push(`${name} is a workshop test file`);
  }
  return errors;
}

/** A release also carries no reviews or testimonials. Each property supplies its own from an approved source. */
export async function releaseFileErrors(root) {
  const reviews = (await listSourceFiles(root)).filter((name) => REVIEW_DATA.test(name) && !REVIEW_CODE.has(name));
  return [...await sourceTestFileErrors(root), ...reviews.map((name) => `${name} looks like a reviews or testimonials file, which a release may not contain`)];
}
