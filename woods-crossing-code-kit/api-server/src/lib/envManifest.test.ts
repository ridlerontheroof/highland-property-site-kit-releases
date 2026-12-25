import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { it } from "node:test";
import { validateKitV2EnvironmentManifest } from "../../../packages/config/src/index";

const source = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../config/release-environment-manifest.json"), "utf8"));
const without = (...names: string[]) => ({ ...source, entries: source.entries.filter((entry: { name: string }) => !names.includes(entry.name)) });

it("SESSION_SECRET and the three VITE names are not required", () => {
  const optional = ["SESSION_SECRET", "VITE_API_URL", "VITE_GA4_MEASUREMENT_ID", "VITE_UTM_STORAGE_KEY"];
  for (const name of optional) assert.equal(source.entries.find((entry: { name: string }) => entry.name === name).required, false, name);
  validateKitV2EnvironmentManifest(without(...optional));
});

it("guard: a required name is still required", () => {
  assert.throws(() => validateKitV2EnvironmentManifest(without("DATABASE_URL")), /DATABASE_URL/);
  const relaxed = structuredClone(source);
  relaxed.entries.find((entry: { name: string }) => entry.name === "DATABASE_URL").required = false;
  assert.throws(() => validateKitV2EnvironmentManifest(relaxed), /DATABASE_URL/);
});
