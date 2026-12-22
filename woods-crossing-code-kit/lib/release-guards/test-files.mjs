/**
 * Workshop test material must never reach a property's site (STD-2026-8).
 * Fictional properties use an `.invalid` address, which can never go live, so
 * only they may use the kit's sample images.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const MARKERS = ["WORKSHOP-FIXTURE", "__workshopFixture"].map((marker) => Buffer.from(marker));
export const SAMPLE_IMAGES = Object.freeze(["/images/example.svg", "/images/example-floor-plan.svg"]);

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
    if (MARKERS.some((marker) => bytes.includes(marker))) errors.push(`${name} is marked as a workshop test file`);
    if (!fictional && SAMPLE_IMAGES.includes(name)) errors.push(`${name} is a kit sample image`);
  }
  return errors;
}
