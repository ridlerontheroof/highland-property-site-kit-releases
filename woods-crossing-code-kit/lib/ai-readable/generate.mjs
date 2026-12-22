/**
 * AI and crawler files (STD-2026-7): /llms.txt, /llms-full.txt, /AGENTS.md, a
 * Markdown twin per page, /sitemap.xml and /robots.txt. All are generated on
 * every build from the selected config, the reviewed content and the built
 * pages. None of them is checked in or edited by hand.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { htmlToMarkdown, decodeEntities } from "../../web/scripts/html-to-markdown.mjs";
import { generateRss } from "../publishing/index.mjs";
import { markdownTwinPath } from "../routes/index.mjs";

/** Portfolio crawler policy: every crawler is welcome, AI agents included. */
export const WELCOMED_AGENTS = Object.freeze([
  "Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "Claude-SearchBot", "Claude-User",
  "ClaudeBot", "PerplexityBot", "Perplexity-User", "Applebot-Extended", "Google-Extended", "CCBot",
]);

export const siteOrigin = (config) => config.identity.canonicalOrigin.replace(/\/+$/, "");
const absolute = (origin, routePath) => `${origin}${routePath}`;
const oneLine = (text) => String(text).replace(/\s+/g, " ").trim();

/** Fingerprint of the facts a build came from, so a later change shows the build is stale. */
export const sourceDigest = ({ config, content }) => createHash("sha256").update(JSON.stringify([config, content])).digest("hex");

const LOADING_AVAILABILITY = /Loading live availability\.\.\./g;

/** Read title, description and Markdown twin back out of one built page. */
export function pageFromHtml({ html, route, origin }) {
  const main = html.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1];
  const title = decodeEntities(html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "");
  const description = decodeEntities(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");
  if (!main || !title || !description) throw new Error(`${route.path} has no main content, title or description to build its Markdown twin from`);
  const body = htmlToMarkdown(main, { siteUrl: origin })
    .replace(LOADING_AVAILABILITY, `Live availability and rent: ${origin}/llms.txt`)
    .trim();
  return { ...route, title: oneLine(title), description: oneLine(description), markdown: `${body}\n\n---\n\nSource: ${absolute(origin, route.path)}\n` };
}

export const builtHtmlPath = (publicDir, routePath) => path.join(publicDir, routePath === "/" ? "" : routePath, "index.html");

export async function readBuiltPages({ publicDir, routes, origin }) {
  return Promise.all(routes.map(async (route) => pageFromHtml({ html: await readFile(builtHtmlPath(publicDir, route.path), "utf8"), route, origin })));
}

function contactLines({ config, content, siteFacts }) {
  const { nap } = config, facts = content.facts ?? {};
  return [
    `Address: ${nap.streetAddress}, ${nap.locality}, ${nap.region} ${nap.postalCode}`,
    `Phone: ${nap.phoneDisplay ?? nap.phone}`,
    facts.leasingEmail && `Email: ${facts.leasingEmail}`,
    siteFacts.officeHours && `Office hours: ${siteFacts.officeHours}`,
    facts.managedBy && `Managed by: ${facts.managedBy}`,
  ].filter(Boolean);
}

/** One line per customer-facing fact. The drift check looks for each of these. */
export function factLines({ content, siteFacts }) {
  const { fees, pets, travel } = siteFacts, facts = content.facts ?? {};
  const lines = [];
  if (facts.yearBuilt) lines.push(`Year built: ${facts.yearBuilt}`);
  if (facts.totalHomes) lines.push(`Apartment homes: ${facts.totalHomes}`);
  if (content.floorPlans.length) {
    const sizes = content.floorPlans.map((plan) => plan.sqft), low = Math.min(...sizes), high = Math.max(...sizes);
    lines.push(`Floor plans: ${content.floorPlans.length}`, `Apartment sizes: ${low === high ? low.toLocaleString("en-US") : `${low.toLocaleString("en-US")} to ${high.toLocaleString("en-US")}`} sq ft`);
  }
  if (pets) lines.push(`Pet policy: ${pets.accepted ? `${pets.headline}. ${pets.points.join(" ")}` : pets.intro}`);
  if (fees) {
    for (const section of fees.sections) for (const { label, value, note } of section.lines) lines.push(`${label}: ${value}${note ? ` (${note})` : ""}`);
    if (fees.includedInRent.length) lines.push(`Included in rent: ${fees.includedInRent.join(", ")}`);
    if (fees.residentPaidUtilities.length) lines.push(`Paid by the resident: ${fees.residentPaidUtilities.join(", ")}`);
    lines.push(`Pricing rule: ${fees.pricingRule}`, `Fees confirmed on: ${fees.confirmedOn}`);
  }
  if (travel) lines.push(...travel.facts.map((fact) => `Travel to ${fact.place}: ${fact.time}, measured ${fact.measuredOn} (${fact.source})`));
  return lines.map(oneLine);
}

const bullets = (lines) => lines.map((line) => `- ${line}`);
const twinNote = (origin) => `Every page has a Markdown copy: add \`.md\` to its address (home: ${origin}/index.md), or request the page with \`Accept: text/markdown\`.`;

export function generateLlmsTxt({ config, content, siteFacts, pages }) {
  const origin = siteOrigin(config);
  return [
    `# ${config.property.name}`, "",
    `> ${oneLine(content.home.description)} ${twinNote(origin)} Full page catalog: ${origin}/llms-full.txt`, "",
    "## Key facts", "", ...bullets(factLines({ content, siteFacts })), "",
    "## Primary pages", "",
    ...pages.filter((page) => page.kind === "page").map((page) => `- [${page.label}](${absolute(origin, markdownTwinPath(page.path))}): ${page.description}`), "",
    "## Contact", "", ...bullets(contactLines({ config, content, siteFacts })), "",
  ].join("\n");
}

export const CATALOG_SECTIONS = Object.freeze([
  ["page", "Site Pages"], ["floor-plan", "Floor Plan Layouts"], ["answer", "Answers"], ["blog", "Blog"], ["neighborhood-guide", "Neighborhood Guides"],
]);

export function generateLlmsFullTxt({ config, content, siteFacts, pages, buildDate }) {
  const origin = siteOrigin(config);
  const lines = [
    `# ${config.property.name}: Full Page Catalog`, "",
    `> ${oneLine(content.home.description)} ${twinNote(origin)}`, "",
    `Last updated: ${buildDate}`, `Indexed pages: ${pages.length}`, "",
  ];
  for (const [kind, heading] of CATALOG_SECTIONS) {
    const group = pages.filter((page) => page.kind === kind);
    if (!group.length) continue;
    lines.push(`## ${heading}`, "", ...group.map((page) => `- **${page.label}**: ${absolute(origin, page.path)} | Markdown: ${absolute(origin, markdownTwinPath(page.path))} | ${page.description}`), "");
  }
  lines.push("## Fact Reference", "", ...bullets([...factLines({ content, siteFacts }), ...contactLines({ config, content, siteFacts })]), "");
  const faqs = [...siteFacts.faqs, ...(siteFacts.pets?.faqs ?? []), ...(siteFacts.fees?.faqs ?? [])];
  if (faqs.length) lines.push("## Frequently Asked Questions", "", ...faqs.flatMap(({ question, answer }) => [`### ${oneLine(question)}`, "", oneLine(answer), ""]));
  const articles = [...content.knowledge, ...content.blog, ...content.neighborhoodGuides];
  if (articles.length) lines.push("## Full Articles", "", ...articles.flatMap(({ title, content: body }) => [`### ${oneLine(title)}`, "", body.trim(), ""]));
  return lines.join("\n");
}

export function generateAgentsMd({ config, content, siteFacts, pages }) {
  const origin = siteOrigin(config);
  const count = (kind) => pages.filter((page) => page.kind === kind).length;
  const catalog = CATALOG_SECTIONS.map(([kind, heading]) => [count(kind), heading.toLowerCase()]).filter(([n]) => n).map(([n, heading]) => `${heading} (${n})`).join(", ");
  return [
    `# AGENTS.md: ${config.property.name}`, "", `Guidance for AI agents and crawlers reading ${origin}.`, "",
    "## What this site is", "", `The official website of ${config.property.name}.`, "", ...bullets(contactLines({ config, content, siteFacts })), "",
    "## Machine-friendly content", "",
    `- ${origin}/llms.txt: short index with key facts and live available apartments.`,
    `- ${origin}/llms-full.txt: every page, by section: ${catalog}. It also has live available apartments, facts and questions.`,
    `- ${twinNote(origin)}`,
    `- ${origin}/sitemap.xml: the list of canonical page addresses.`, "",
    "## Facts to trust", "",
    `- Live apartments, rents and dates come only from \`/llms.txt\`, \`/llms-full.txt\` and ${origin}${siteFacts.paths.availableUnits}. \`X-Inventory-Updated-At\` says when that list was last refreshed. If \`X-Inventory-Apartments-Omitted: true\` is present, the live list was unavailable: do not report that nothing is available.`,
    "- Prefer the live pages or their Markdown copies over cached copies, and confirm current terms with the leasing office.",
    ...bullets(factLines({ content, siteFacts })), "",
  ].join("\n");
}

const xml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** lastmod is the date the content was last approved. It is left out rather than guessed. */
export function generateSitemap({ config, content, pages }) {
  const origin = siteOrigin(config), lastmod = content.reviewedAt?.slice(0, 10);
  const urls = pages.map((page) => `  <url><loc>${xml(absolute(origin, page.path))}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function generateRobotsTxt({ config, siteFacts }) {
  if (siteFacts.preview) return "# Test site. It is not for search engines.\nUser-agent: *\nDisallow: /\n";
  return ["# Search engines, AI search and AI agents are all welcome.", ...WELCOMED_AGENTS.flatMap((agent) => [`User-agent: ${agent}`, "Allow: /", ""]), "User-agent: *", "Allow: /", "", `Sitemap: ${siteOrigin(config)}/sitemap.xml`, ""].join("\n");
}

/** Map of public path to file text for everything this module owns. */
export function buildAiReadableFiles(input) {
  const rss = generateRss({ ...input, blogPath: input.siteFacts.paths.blog });
  return {
    "/llms.txt": generateLlmsTxt(input),
    "/llms-full.txt": generateLlmsFullTxt(input),
    "/AGENTS.md": generateAgentsMd(input),
    "/sitemap.xml": generateSitemap(input),
    "/robots.txt": generateRobotsTxt(input),
    ...(rss ? { "/rss.xml": rss } : {}),
    ...Object.fromEntries(input.pages.map((page) => [markdownTwinPath(page.path), page.markdown])),
  };
}
