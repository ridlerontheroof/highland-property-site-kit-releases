import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkAiReadable, lintHardcodedFacts } from "../ai-readable/check.mjs";
import { buildAiReadableFiles, builtHtmlPath, readBuiltPages, siteOrigin, sourceDigest } from "../ai-readable/generate.mjs";
import { fetchInventory, insertLiveSection, LIVE_HEADING, renderLiveSection } from "../ai-readable/live.mjs";
import { buildSiteFacts } from "../site-facts.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

/** Publish a small stand-in site, run `change` on it, and return what the drift check reports. */
async function checkSite(change = async () => {}) {
  const publicDir = await mkdtemp(path.join(tmpdir(), "kit-ai-readable-"));
  try {
    const { config, content } = fixture();
    const siteFacts = buildSiteFacts({ config, content, today: TODAY });
    const feeText = siteFacts.fees.sections.flatMap((section) => section.lines).map((line) => `<li>${line.label} ${line.value}</li>`).join("");
    for (const route of siteFacts.routes) {
      const file = builtHtmlPath(publicDir, route.path);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, `<html><head><title>${route.label}</title><meta name="description" content="About ${route.label}"></head><body><main><h1>${route.label}</h1><ul>${route.path === "/fees" ? feeText.replaceAll("'", "&#x27;") : ""}</ul></main></body></html>`);
    }
    const pages = await readBuiltPages({ publicDir, routes: siteFacts.routes, origin: siteOrigin(config) });
    for (const [name, text] of Object.entries(buildAiReadableFiles({ config, content, siteFacts, pages, buildDate: TODAY }))) await writeFile(path.join(publicDir, name), text);
    const site = { config, content, publicDir, buildInfo: { buildDate: TODAY, sourceDigest: sourceDigest({ config, content }) } };
    await change(site);
    return (await checkAiReadable({ ...site, siteFacts: buildSiteFacts({ ...site, today: TODAY }) })).errors.join("\n");
  } finally {
    await rm(publicDir, { recursive: true, force: true });
  }
}
const edit = async (file, from, to) => { const text = await readFile(file, "utf8"); assert.ok(text.includes(from), from); await writeFile(file, text.replace(from, () => to)); };

test("a fresh build passes", async () => assert.equal(await checkSite(), ""));

test("a changed fee fails until the site is built again", async () => {
  const errors = await checkSite(({ content }) => { content.fees.moveIn[1].amounts[0].amount = 99; });
  assert.match(errors, /changed after this build/);
  assert.match(errors, /AGENTS\.md is missing the current fact "Application fee: \$99/);
  assert.match(errors, /\/fees does not show "Application fee: \$99/);
});

test("a page edited after the build makes its Markdown copy stale", async () => {
  assert.match(await checkSite(({ publicDir }) => edit(builtHtmlPath(publicDir, "/amenities"), "<h1>Amenities", "<h1>New amenities")), /\/amenities\.md is stale/);
});

test("hand-edited, missing and leftover files fail", async () => {
  for (const name of ["llms.txt", "llms-full.txt", "AGENTS.md", "sitemap.xml", "robots.txt", "index.md"]) {
    assert.match(await checkSite(({ publicDir }) => writeFile(path.join(publicDir, name), "old")), new RegExp(`${name} is stale`));
    assert.match(await checkSite(({ publicDir }) => rm(path.join(publicDir, name))), new RegExp(`${name} is missing`));
  }
  assert.match(await checkSite(({ publicDir }) => writeFile(path.join(publicDir, "old-page.md"), "old")), /old-page\.md has no matching public page/);
  assert.match(await checkSite(({ publicDir }) => writeFile(path.join(publicDir, "llms.txt.br"), "old")), /compressed copy/);
});

test("a new page is picked up everywhere or the check fails", async () => {
  const errors = await checkSite(async ({ content, publicDir }) => {
    content.knowledge.push({ slug: "new-answer", title: "New answer", excerpt: "New", content: "A new fictional answer for testing." });
    await mkdir(path.join(publicDir, "knowledge/new-answer"), { recursive: true });
    await writeFile(path.join(publicDir, "knowledge/new-answer/index.html"), '<title>New answer</title><meta name="description" content="New"><main><h1>New answer</h1></main>');
  });
  for (const name of ["llms-full\\.txt", "sitemap\\.xml", "knowledge/new-answer\\.md"]) assert.match(errors, new RegExp(name));
});

test("template leftovers and banned terms fail", async () => {
  assert.match(await checkSite(({ content }) => { content.home.description = "Call [CONFIRM phone]"; }), /leftover template text/);
  assert.match(await checkSite(({ config }) => { config.seo.bannedTerms = ["Example City"]; }), /banned term/);
});

test("a resident's apartment and pet limits outside the approved policy stay out", async () => {
  const withFaq = (answer) => checkSite(({ content }) => { content.faqs.push({ question: "Question?", answer }); });
  assert.match(await withFaq("Ask for the resident of apartment 204."), /names "apartment 204"/);
  assert.match(await withFaq("A weight limit applies."), /"weight limit", which is not in the approved pet policy/);
  assert.doesNotMatch(await withFaq("An apartment 10 minutes from the park, or an apartment 2-bed plan."), /names "/);
});

test("live apartments are added per request with the required monthly charge", () => {
  const options = { origin: "https://example.invalid", rentDisclosures: { 2: "Plus a $22 monthly utility fee." } };
  const inventory = { updatedAt: "2030-01-02T03:04:05.000Z", units: [{ unit: "12", bedrooms: 2, bathrooms: 1.5, sqft: 1987, rent: 2345, availableOn: "2030-04-05" }, { unit: "14", bedrooms: null, bathrooms: null, sqft: null, rent: null, availableOn: null }] };
  const live = renderLiveSection(inventory, options);
  assert.match(live, /- Apartment 12: two-bedroom, 1\.5 bath, 1,987 sq ft, \$2,345\* per month \(plus a \$22 monthly utility fee\), available 2030-04-05/);
  assert.match(live, /- Apartment 14: ask the leasing office for rent, ask the leasing office for the move-in date/);
  assert.match(renderLiveSection({ ...inventory, units: [] }, options), /No apartments are listed right now/);
  assert.match(renderLiveSection(null, options), /does not mean that no apartments are available/);
  const text = insertLiveSection("# A\n\n## Key facts\n\n- $1\n\n## Primary pages\n\n- x\n", live);
  assert.ok(text.indexOf("## Key facts") < text.indexOf(LIVE_HEADING) && text.indexOf(LIVE_HEADING) < text.indexOf("## Primary pages"));
});

test("an unreadable availability response counts as an outage, never as zero apartments", async () => {
  const reply = (body, ok = true) => async () => ({ ok, json: async () => body });
  assert.equal(await fetchInventory("https://x.invalid", { fetchImpl: reply({ units: [] }) }), null);
  assert.equal(await fetchInventory("https://x.invalid", { fetchImpl: reply({}, false) }), null);
  assert.equal(await fetchInventory("https://x.invalid", { fetchImpl: async () => { throw new Error("down"); } }), null);
  assert.deepEqual(await fetchInventory("https://x.invalid/", { fetchImpl: reply({ units: [], updatedAt: "2030-01-02T03:04:05.000Z" }) }), { units: [], updatedAt: "2030-01-02T03:04:05.000Z" });
});

test("facts typed into a page component are refused", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "kit-lint-"));
  try {
    for (const line of ["<p>Application fee: $50</p>", "<p>Homes from 700 sq ft</p>", "<p>Up to 2 pets</p>"]) {
      await writeFile(path.join(directory, "Page.tsx"), line);
      assert.equal((await lintHardcodedFacts([directory], directory)).length > 0, true, line);
    }
    await writeFile(path.join(directory, "Page.tsx"), "// $50\n<p>${unit.rent}</p>");
    assert.deepEqual(await lintHardcodedFacts([directory], directory), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
