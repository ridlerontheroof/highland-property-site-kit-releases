import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { buildSiteFacts } from "../lib/site-facts.mjs";

export const root = resolve(import.meta.dirname, "..");
export const publicDir = resolve(root, "web/dist/public");
export const buildInfoPath = resolve(root, "web/dist/build-info.json");

/** Load the selected property's config, reviewed content and derived facts. */
export async function loadSelected(configPath = process.env.PROPERTY_CONFIG_PATH) {
  if (!configPath) throw new Error("PROPERTY_CONFIG_PATH is required");
  const path = resolve(root, configPath);
  const config = JSON.parse(await readFile(path, "utf8"));
  const content = JSON.parse(await readFile(resolve(dirname(path), config.contentManifestPath), "utf8"));
  return { config, content, siteFacts: buildSiteFacts({ config, content, requireAll: process.env.CONTENT_PHASE !== "build" }) };
}
