// Serves the finished build with the shipped static server and checks every page a visitor can open.
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import axe from "axe-core";
import { JSDOM } from "jsdom";
import { LIVE_HEADING } from "../lib/ai-readable/live.mjs";
import { buildTagErrors } from "../lib/build-tag.mjs";
import { loadSelected, root } from "./lib-selected-property.mjs";

if (!process.env.PROPERTY_CONFIG_PATH) throw new Error("PROPERTY_CONFIG_PATH is required for selected-property acceptance");
const { config, content, siteFacts } = await loadSelected();
const { paths, routes, redirects, residents, reviews } = siteFacts;
const generated = await readFile(resolve(root, "web/src/data/generated.ts"), "utf8");
if (/Math\.random|unsplash|href=["']#|lorem ipsum|full content here|placeholder/i.test(generated)) throw new Error("selected source contains fabricated/placeholder content");

// With an address, check that live site. Without one, start the server on the finished build.
const liveSite = process.argv[2]?.replace(/\/$/, "");
const base = liveSite ?? "http://127.0.0.1:4530";
const server = liveSite ? null : spawn(process.execPath, ["web/server/index.mjs"], { cwd: root, env: { ...process.env, PORT: "4530" }, detached: true, stdio: "ignore" });
const get = async (path, options) => {
  for (let i = 0; i < 80; i++) {
    try { return await fetch(base + path, options); } catch { await new Promise((done) => setTimeout(done, 50)); }
  }
  throw new Error(`${base}${path} did not answer`);
};
const need = (condition, message) => { if (!condition) throw new Error(message); };
const BLOCKING = ["document-title", "html-has-lang", "image-alt", "label", "button-name", "link-name", "landmark-one-main", "page-has-heading-one"];
const collectTypes = (value, types = new Set()) => {
  if (Array.isArray(value)) value.forEach((item) => collectTypes(item, types));
  else if (value && typeof value === "object") {
    [value["@type"]].flat().filter(Boolean).forEach((type) => types.add(type));
    Object.values(value).forEach((item) => collectTypes(item, types));
  }
  return types;
};
const origin = config.identity.canonicalOrigin.replace(/\/$/, "");

try {
  const pages = new Map(), seen = { title: new Set(), description: new Set() }, graphs = new Set();
  for (const { path } of routes) {
    const response = await get(path);
    need(response.status === 200, `${path} returned ${response.status}`);
    const html = await response.text(), dom = new JSDOM(html, { runScripts: "outside-only" }), { document } = dom.window;
    const meta = (selector) => document.querySelector(selector)?.getAttribute("content");
    need(html.includes(config.property.name), `${path} lacks selected property`);
    need(document.querySelectorAll("h1").length === 1, `${path} must contain exactly one h1`);
    need(document.querySelector('link[rel="canonical"]')?.href === origin + path, `${path} has the wrong canonical address`);
    for (const [name, value] of [["title", document.title], ["description", meta('meta[name="description"]')]]) {
      need(value && !seen[name].has(value), `${path} needs its own ${name}`);
      seen[name].add(value);
    }
    need(meta('meta[property="og:title"]') && meta('meta[name="twitter:title"]'), `${path} social tags missing`);
    const graph = [...document.querySelectorAll('script[type="application/ld+json"]')].map((script) => script.textContent);
    need(graph.length > 0, `${path} JSON-LD missing`);
    graphs.add(graph.join("|"));
    need(document.querySelector('main a[href^="/"], nav a[href^="/"]'), `${path} lacks internal links`);
    dom.window.eval(axe.source);
    const { violations } = await dom.window.axe.run(document, { rules: { "color-contrast": { enabled: false } } });
    const blocking = violations.filter(({ id }) => BLOCKING.includes(id));
    need(blocking.length === 0, `${path} accessibility: ${blocking.map(({ id }) => id).join(",")}`);
    pages.set(path, { html, document, types: collectTypes(graph.map((text) => JSON.parse(text))) });
  }
  const tagErrors = buildTagErrors([...pages].map(([path, { html }]) => [`${path}.html`, html]));
  need(tagErrors.length === 0, tagErrors.join("; "));
  need(graphs.size > 1, "all routes emit identical JSON-LD");

  if (residents) {
    // In the desktop bar and in the phone menu: after every page, right before the tour button. The Residents page has no tour button.
    for (const [path, { document }] of pages) for (const menu of ["Main", "Menu"]) {
      const portal = [...document.querySelectorAll(`header nav[aria-label="${menu}"] a`)].at(path === paths.residents ? -1 : -2);
      need(portal?.getAttribute("href") === residents.portalUrl, `${path} needs the resident portal as the last page link in its ${menu} navigation`);
      need(portal.target === "_blank" && portal.relList.contains("noopener") && portal.textContent.includes(residents.navLabel), `${path} resident portal link must open in a new tab`);
    }
  }
  if (paths.residents) {
    // People who live here came for resident services (owner decision, 2026-12-27).
    const leasing = [...pages.get(paths.residents).document.querySelectorAll("a[href]")].filter((link) => link.getAttribute("href") === paths.availableUnits || link.getAttribute("href") === paths.scheduleTour || /schedule a tour|availab/i.test(link.textContent));
    need(leasing.length === 0, `${paths.residents} must not offer Availability or Schedule a Tour: ${leasing.map((link) => link.textContent).join(", ")}`);
  }
  if (siteFacts.showMap) need([...pages.values()].some(({ document }) => document.querySelector('iframe[src^="https://maps.google.com/"]')), "the map must be part of the page, not wait for a scroll");
  if (paths.gallery) for (const image of content.gallery) {
    const { document } = pages.get(paths.gallery);
    need([...document.images].some(({ alt, attributes }) => alt === image.alt && attributes.width?.value === String(image.width) && attributes.height?.value === String(image.height)), `gallery metadata missing: ${image.src}`);
  }
  for (const plan of content.floorPlans) need(pages.get(paths.floorPlans).html.includes(plan.name), `floor plan missing: ${plan.name}`);
  const seed = await (await get("/availability-seed.json")).json();
  need(seed.adapter === "selected-content-seed" && seed.propertySlug === config.property.slug && seed.floorPlans.length === content.floorPlans.length, "deterministic availability adapter failed");

  const trap = pages.get(paths.contact).document.querySelector("form #xh_note");
  need(trap && trap.tabIndex === -1 && trap.closest('[aria-hidden="true"]')?.style.left === "-10000px", "contact form bot trap is missing or reachable");
  const consent = pages.get(paths.contact).document.querySelector('form a[href$="#sms-terms"]');
  need(consent && pages.get(paths.privacy).document.getElementById("sms-terms"), "contact form must link to the text message terms");

  const requireType = (path, ...types) => types.forEach((type) => need(pages.get(path).types.has(type), `${path} requires ${type} JSON-LD`));
  if (paths.faqs) requireType(paths.faqs, "FAQPage");
  if (paths.fees) requireType(paths.fees, "FAQPage");
  for (const plan of content.floorPlans) requireType(`${paths.floorPlans}/${plan.slug}`, "FloorPlan");
  for (const [key, type] of [["knowledge", "Article"], ["blog", "BlogPosting"], ["neighborhoodGuides", "Article"]]) {
    if (!paths[key]) continue;
    requireType(paths[key], "CollectionPage", "ItemList");
    for (const article of content[key]) {
      const path = `${paths[key]}/${article.slug}`;
      need(pages.get(path).html.includes(article.title), `article missing: ${path}`);
      requireType(path, type);
    }
  }

  const twin = (path) => (path === "/" ? "/index.md" : `${path}.md`);
  for (const asset of ["/AGENTS.md", "/robots.txt", "/sitemap.xml", "/llms.txt", "/llms-full.txt", ...routes.map(({ path }) => twin(path))]) need((await get(asset)).ok, `${asset} missing`);
  for (const [from, to] of Object.entries(redirects)) {
    const response = await get(`${from}?utm_source=test`, { redirect: "manual" });
    need(response.status === 301 && response.headers.get("location")?.split("?")[0] === to.split("?")[0], `old address failed: ${from}`);
    if (to.startsWith("/")) need((await get(to, { redirect: "manual" })).status === 200, `old address ${from} needs more than one hop`);
  }
  if (liveSite && new URL(liveSite).origin === origin) {
    // The other spelling of the address reaches this app, not a registrar's forwarding, and keeps the whole query.
    const { hostname } = new URL(origin), other = hostname.startsWith("www.") ? hostname.slice(4) : `www.${hostname}`, query = "?source=redirect-check&gclid=a%2Fb";
    const moved = await fetch(`https://${other}/${query}`, { redirect: "manual" });
    need([301, 308].includes(moved.status) && moved.headers.get("location") === `${origin}/${query}`, `https://${other} must redirect to ${origin} with its query, but answered ${moved.status} to ${moved.headers.get("location")}`);
    need(!/squarespace/i.test(moved.headers.get("server") ?? ""), `https://${other} is forwarded by the registrar; point it at this app`);
  }
  if (liveSite) {
    // The page and llms.txt must list the same apartments, read as a crawler without JavaScript reads them.
    const page = await get(paths.availableUnits), html = await page.text(), listed = (await (await get("/llms.txt")).text()).split(LIVE_HEADING)[1]?.split("\n## ")[0] ?? "";
    need(page.headers.get("x-inventory-updated-at"), `${paths.availableUnits} arrived without the live apartment list`);
    for (const [, unit] of listed.matchAll(/^- Apartment (.+?): /gm)) need(html.includes(`>Apartment ${unit}<`) || html.includes(`Apartment <!-- -->${unit}<`), `${paths.availableUnits} does not list apartment ${unit}`);
  }
  const unknown = await get("/__selected-property-unknown");
  need(unknown.status === 404 && /noindex/i.test(await unknown.text()), "true 404/noindex failed");
  // A site that only reports policy violations sends the same policy under the other name.
  const policyOf = async (path) => { const { headers } = await get(path); return headers.get("content-security-policy") ?? headers.get("content-security-policy-report-only") ?? ""; };
  const policy = await policyOf(paths.contact);
  need(!/places\.googleapis\.com/.test(policy), "Google review sources are allowed only on the reviews page");
  if (reviews) need(/places\.googleapis\.com/.test(await policyOf(paths.reviews)), "the reviews page cannot load Google reviews");

  const { document: home, html: homeHtml } = pages.get("/");
  const asset = async (selector, attribute) => (await get(home.querySelector(selector).getAttribute(attribute))).text();
  const css = await asset('link[rel="stylesheet"][href^="/assets/"]', "href"), script = await asset('script[type="module"][src^="/assets/"]', "src");
  for (const contract of [/\.flex[{,]/, /\.hidden[{,]/, /\.py-24[{,]/, /\.text-(?:sm|xl)[{,]/, /@media/, /\.sr-only\{[^}]*clip-path:inset\(50%\)/]) need(contract.test(css), `compiled utility CSS contract missing: ${contract}`);
  for (const needed of ["/api/availability", "/api/leads", "elapsedMs", "bedrooms", "bathrooms", "sqft", "availableOn"]) need(script.includes(needed), `web build lacks ${needed}`);
  for (const stale of ["floorPlanId", "floorPlanName", "availableDate"]) need(!script.includes(stale), `web uses nonexistent availability field: ${stale}`);
  for (const event of ["page_view", "generate_lead", "outbound_click", "phone_click", "form_error", "attr_visit_source", "attr_utm_params"]) need(homeHtml.includes(event), `tracking script lacks ${event}`);
  process.stdout.write(`selected-property acceptance passed: ${routes.length} pages and ${Object.keys(redirects).length} old addresses for ${config.property.slug}\n`);
} finally {
  if (server) try { process.kill(-server.pid, "SIGTERM"); } catch {}
}
