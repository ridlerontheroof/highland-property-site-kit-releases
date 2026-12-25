import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mailSettingErrors } from "../lib/mail-settings/index.mjs";
import { buildRouteTable } from "../lib/routes/index.mjs";

const root = resolve(import.meta.dirname, "..");
const path = resolve(root, process.argv[2] || process.env.PROPERTY_CONFIG_PATH || "config/example-property-config.json");
const config = JSON.parse(readFileSync(path, "utf8"));
const content = JSON.parse(readFileSync(resolve(path, "..", config.contentManifestPath), "utf8"));
const paths = Object.fromEntries(buildRouteTable({ config, content }).filter((route) => route.kind === "page").map((route) => [route.key, route.path]));
const errors = mailSettingErrors({ config, env: process.env, paths });
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Mail settings are present.");
