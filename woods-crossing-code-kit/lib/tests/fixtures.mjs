import { readFileSync } from "node:fs";

const read = (name) => JSON.parse(readFileSync(new URL(`../../config/${name}`, import.meta.url), "utf8"));

/** Fresh copies of the fictional release fixture. */
export const fixture = () => ({ config: read("example-property-config.json"), content: read("release-content-manifest.json") });

/** The same fixture at a fictional Illinois address, where the standard pet policy applies. */
export function illinoisFixture(locality = "Evanston") {
  const { config, content } = fixture();
  Object.assign(config.nap, { locality, region: "IL", postalCode: "60000" });
  delete content.pets.policy;
  return { config, content };
}
