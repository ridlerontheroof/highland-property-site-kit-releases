/**
 * Drift check (STD-2026-7). It rebuilds every AI and crawler file from the
 * current config, content and built pages, and compares the result with what is
 * about to be published. Any stale, missing or hand-edited file fails the build.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { buildAiReadableFiles, builtHtmlPath, factLines, readBuiltPages, siteOrigin, sourceDigest } from "./generate.mjs";
import { LIVE_HEADING } from "./live.mjs";

const TEMPLATE_MARKERS = [/\{\{[^}]+\}\}/, /<%[\s\S]*?%>/, /\[CONFIRM[^\]]*\]/i, /\[TODO[^\]]*\]/i, /<!--[\s\S]*?-->/, /\\n/, /\bundefined\b/, /\[object Object\]/, /\bNaN\b/];
/** "Apartment 204" or "Unit A-104", but not "an apartment 10 minutes from the park". */
const UNIT_NUMBER = /\b(?:unit|apt\.?|apartment)\s+#?(?:\d+[a-z]?|[a-z]-?\d+[a-z]?)\b(?![-/,.]\d|[\s-]+(?:min|mile|block|step|bed|bath|sq|hour|day|week|month|year|percent))/i;
/** Pet limits may appear only when the property's approved pet policy says them. */
const PET_LIMITS = /\b(?:breed\s+restrictions?|weight\s+limits?|restricted\s+breeds?)\b/gi;
const AI_FILES = ["/llms.txt", "/llms-full.txt", "/AGENTS.md"];

async function listFiles(directory) {
  const out = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) out.push(...await listFiles(full)); else out.push(full);
  }
  return out;
}

export async function checkAiReadable({ config, content, siteFacts, publicDir, buildInfo, draft = false }) {
  const errors = [], origin = siteOrigin(config);
  if (buildInfo.sourceDigest !== sourceDigest({ config, content })) errors.push("the property config or content changed after this build; build the site again");
  const pages = await readBuiltPages({ publicDir, routes: siteFacts.routes, origin });
  const expected = buildAiReadableFiles({ config, content, siteFacts, pages, buildDate: buildInfo.buildDate });
  const actual = {};
  for (const [name, text] of Object.entries(expected)) {
    actual[name] = await readFile(path.join(publicDir, name), "utf8").catch(() => null);
    if (actual[name] === null) errors.push(`${name} is missing`);
    else if (actual[name] !== text) errors.push(`${name} is stale or was edited by hand; it differs from a fresh copy`);
  }

  const onDisk = (await listFiles(publicDir)).map((file) => `/${path.relative(publicDir, file).split(path.sep).join("/")}`);
  for (const name of onDisk) {
    if (name.endsWith(".md") && !(name in expected)) errors.push(`${name} has no matching public page`);
    if (/\.(?:md|txt|xml)\.(?:br|gz)$/.test(name)) errors.push(`${name} is a compressed copy that can go stale; remove it`);
    if (name.endsWith("/index.html") && name !== "/index.html" && !siteFacts.routes.some((route) => `${route.path}/index.html` === name)) errors.push(`${name} is a built page that is not in the route table`);
  }

  const sitemap = [...(actual["/sitemap.xml"] ?? "").matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  if (sitemap.length !== siteFacts.routes.length) errors.push(`sitemap.xml lists ${sitemap.length} pages but the site has ${siteFacts.routes.length}`);
  for (const file of AI_FILES) if (sitemap.some((url) => url.endsWith(file))) errors.push(`sitemap.xml must not list ${file}`);
  for (const url of sitemap) if (!actual["/llms-full.txt"]?.includes(`: ${url} |`)) errors.push(`/llms-full.txt does not list ${url}`);

  const facts = factLines({ content, siteFacts });
  for (const file of AI_FILES) {
    const text = actual[file] ?? "";
    for (const fact of facts) if (!text.includes(fact)) errors.push(`${file} is missing the current fact "${fact}"`);
    if (text.includes(LIVE_HEADING)) errors.push(`${file} has a saved apartment list; live apartments are added on each request`);
    for (const link of text.matchAll(/https?:\/\/[^\s)|`]+/g)) {
      if (!link[0].startsWith(`${origin}/`)) continue;
      const target = link[0].slice(origin.length).replace(/[.,;:]+$/, "");
      const known = target in expected || siteFacts.routes.some((route) => route.path === target) || onDisk.includes(target);
      if (!known) errors.push(`${file} links to ${target}, which does not exist`);
    }
  }

  if (siteFacts.fees) {
    const feesPage = (await readFile(builtHtmlPath(publicDir, siteFacts.paths.fees), "utf8")).replace(/<!--[\s\S]*?-->/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
    for (const section of siteFacts.fees.sections) for (const { label, value } of section.lines) if (!feesPage.includes(label) || !feesPage.includes(value)) errors.push(`/fees does not show "${label}: ${value}"`);
    const description = pages.find((page) => page.path === siteFacts.paths.fees).description;
    if (description.includes("$")) errors.push("/fees description must not contain dollar amounts, which go stale in search results");
  }

  const petPolicy = JSON.stringify(siteFacts.pets ?? "").toLowerCase();
  for (const [name, text] of Object.entries(expected)) {
    const unit = text.replaceAll(config.nap.streetAddress, "").match(UNIT_NUMBER);
    if (unit) errors.push(`${name} names "${unit[0]}"; only the live list may name an apartment, so no resident's home is published`);
    for (const [phrase] of text.matchAll(PET_LIMITS)) if (!petPolicy.includes(phrase.toLowerCase())) errors.push(`${name} says "${phrase}", which is not in the approved pet policy`);
  }

  const banned = [...(config.seo.competitorNames ?? []), ...(config.seo.bannedTerms ?? [])];
  for (const [name, text] of Object.entries(expected)) {
    for (const marker of TEMPLATE_MARKERS) { if (draft && marker.source.includes("CONFIRM")) continue; const hit = text.match(marker); if (hit) errors.push(`${name} contains leftover template text "${hit[0].slice(0, 40)}"`); }
    for (const term of banned) if (new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) errors.push(`${name} mentions the banned term "${term}"`);
  }
  return { ok: errors.length === 0, errors, pages: pages.length, files: Object.keys(expected).length };
}

const HARDCODED_FACTS = [
  ["dollar amount", /\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?/],
  ["square footage", /\b\d{3,4}\s*(?:sq\.?\s*ft\.?|sqft|square\s+feet|sf)\b/i],
  ["pet limit", /\b(?:up\s+to\s+(?:\d+|one|two|three|four)|(?:max(?:imum)?|limit)\s*(?:of\s*)?\d+|\d+)\s+(?:pets?|cats?|dogs?)\b/i],
  ["fee", /\b(?:application|admin(?:istrative)?|pet|parking|storage|move[- ]?in|security)\s+(?:fee|deposit|rent)\b[^.\n]{0,30}\b\d+\b/i],
];

/** A page or component may not carry a customer-facing fact in its own source. */
export async function lintHardcodedFacts(directories, root) {
  const errors = [];
  for (const directory of directories) for (const file of await listFiles(directory)) {
    if (!/\.[jt]sx?$/.test(file)) continue;
    (await readFile(file, "utf8")).split(/\r?\n/).forEach((line, index) => {
      if (/^\s*(?:\/\/|\/?\*|import\s)/.test(line)) return;
      for (const [kind, pattern] of HARDCODED_FACTS) {
        const hit = line.match(pattern);
        if (hit) errors.push(`${path.relative(root, file)}:${index + 1} has a hard-coded ${kind} "${hit[0]}"; read it from the content manifest`);
      }
    });
  }
  return errors;
}
