import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { isPreview, localDate, publishedContent } from "../lib/publishing/index.mjs";
import { buildSiteFacts } from "../lib/site-facts.mjs";

export const root = resolve(import.meta.dirname, "..");
export const publicDir = resolve(root, "web/dist/public");
export const buildInfoPath = resolve(root, "web/dist/build-info.json");

/** Today at the property. A test site can look ahead to a later date to review scheduled articles. */
export function buildDay(config, asOf = process.env.PREVIEW_AS_OF) {
  if (!asOf) return localDate(config.nap.timezone);
  if (!isPreview(config)) throw new Error("PREVIEW_AS_OF works only on a test site (siteMode \"preview\")");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error("PREVIEW_AS_OF must be YYYY-MM-DD");
  return asOf;
}

/** The Google IDs of every Highland property, kept with the project and never in this public kit. */
export async function loadIdRegistry(config, configPath) {
  const path = config.analytics?.idRegistryPath;
  return path ? JSON.parse(await readFile(resolve(dirname(configPath), path), "utf8")) : null;
}

/**
 * Load the selected property's config, reviewed content and derived facts.
 * `content` holds only what may be published today; `allContent` is the full manifest.
 */
export async function loadSelected(configPath = process.env.PROPERTY_CONFIG_PATH) {
  if (!configPath) throw new Error("PROPERTY_CONFIG_PATH is required");
  const path = resolve(root, configPath);
  const config = JSON.parse(await readFile(path, "utf8"));
  const allContent = JSON.parse(await readFile(resolve(dirname(path), config.contentManifestPath), "utf8"));
  const today = buildDay(config), content = publishedContent(allContent, today);
  return { config, allContent, content, today, siteFacts: buildSiteFacts({ config, content, today, requireAll: process.env.CONTENT_PHASE !== "build" }) };
}
