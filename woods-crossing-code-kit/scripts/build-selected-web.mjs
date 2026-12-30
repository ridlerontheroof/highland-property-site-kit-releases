import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { buildAiReadableFiles, builtHtmlPath, readBuiltPages, siteOrigin, sourceDigest } from "../lib/ai-readable/generate.mjs";
import { fillPage, livePagePaths } from "../lib/live-pages.mjs";
import { SAMPLE_IMAGES } from "../lib/release-guards/test-files.mjs";
import { SAMPLE_SHARE_IMAGE } from "../lib/seo/share-image.mjs";
import { buildTag, currentCommit } from "../lib/build-tag.mjs";
import { localDate } from "../lib/publishing/index.mjs";
import { noscriptTag, trackingScript, trackingSettings } from "../lib/tracking/index.mjs";
import { buildInfoPath, loadSelected, publicDir, root } from "./lib-selected-property.mjs";

if (!process.env.PROPERTY_CONFIG_PATH) throw new Error("PROPERTY_CONFIG_PATH is required for selected web build");
const configPath = resolve(root, process.env.PROPERTY_CONFIG_PATH);
const { config, content, siteFacts, today } = await loadSelected();
// Read before the build starts, so it names the code that is built.
const buildMeta = buildTag({ commit: currentCommit(root), date: localDate(config.nap.timezone) });
const run = (command, args, env) => execFileSync(command, args, { cwd: root, env, stdio: "inherit" });

const { favicon, tokens } = config.brand;
const usedImages = [...(favicon ? [favicon] : []), ...content.gallery.map((image) => image.src), ...content.floorPlans.flatMap((plan) => plan.image ?? []), ...(config.seo.shareImage?.startsWith("/") ? [config.seo.shareImage] : [])];
for (const src of usedImages) {
  if (!src.startsWith("/") || src.includes("..")) throw new Error(`unsupported local image path: ${src}`);
  try { await readFile(resolve(root, `web/public${src}`)); } catch { throw new Error(`manifest-referenced local image is missing: ${src}`); }
}
run(process.execPath, [resolve(root, "scripts/generate-selected-property.mjs"), configPath], { ...process.env, CONTENT_PHASE: process.env.CONTENT_PHASE || "prelaunch" });

await rm(buildInfoPath, { force: true });
const env = process.env;
const vite = ["--filter", "@highland/property-web", "exec", "vite", "build"];
// The browser and server bundles do not depend on each other, so they build at the same time (KP-34).
const bundles = await Promise.allSettled([vite, [...vite, "--ssr", "src/entry-server.tsx", "--outDir", "dist/server"]].map((args) => promisify(execFile)("pnpm", args, { cwd: root, env, maxBuffer: 1 << 26 })));
for (const bundle of bundles) {
  if (bundle.status === "rejected") throw new Error(`web bundle failed:\n${bundle.reason.stdout}${bundle.reason.stderr}`);
  process.stdout.write(bundle.value.stdout);
}
for (const image of [...SAMPLE_IMAGES, SAMPLE_SHARE_IMAGE]) if (!usedImages.includes(image)) await rm(resolve(publicDir, `.${image}`), { force: true });

const { render } = await import(`${pathToFileURL(resolve(root, "web/dist/server/entry-server.js")).href}?v=${Date.now()}`);
// Without its own icon, a site gets its initial on the brand color, so the browser never asks for a missing one.
if (!favicon) {
  const hsl = (color) => (/^hsl/i.test(color) ? color : `hsl(${color})`);
  const colors = { primary: "150 25% 25%", "primary-foreground": "0 0% 100%", ...tokens?.colors };
  const initial = (config.property.shortName || config.property.name).replace(/^the\s+/i, "").match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? "";
  await writeFile(resolve(publicDir, "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="8" fill="${hsl(colors.primary)}"/><text x="24" y="34" font-family="Georgia, serif" font-size="30" text-anchor="middle" fill="${hsl(colors["primary-foreground"])}">${initial}</text></svg>\n`);
}
const headExtras = `<link rel="icon" href="${favicon ?? "/favicon.svg"}">${siteFacts.preview ? '<meta name="robots" content="noindex, nofollow">' : ""}${siteFacts.paths.blog ? `<link rel="alternate" type="application/rss+xml" title="${config.property.name.replace(/[&"<]/g, "")}" href="/rss.xml">` : ""}`;
const tracking = trackingSettings({ config, routes: siteFacts.routes });
const template = (await readFile(resolve(publicDir, "index.html"), "utf8"))
  .replace(/\s*<meta name="description"[^>]*>/g, "")
  .replace(/\s*<meta property="og:(?:title|description)"[^>]*>/g, "")
  // First in the head, so the visit source is saved before any other script runs.
  .replace("<head>", () => `<head>${buildMeta}${trackingScript(tracking)}`)
  .replace("<body>", () => `<body>${noscriptTag(tracking)}`)
  .replace("</head>", () => `${headExtras}</head>`);
for (const { path } of siteFacts.routes) {
  const { head, html } = await render(path);
  const file = builtHtmlPath(publicDir, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, fillPage(template.replace(/<title>.*?<\/title>/s, "").replace("</head>", () => `${head}</head>`), html));
}
const notFound = await render("/404");
await writeFile(resolve(publicDir, "404.html"), fillPage(template.replace(/<title>.*?<\/title>/s, "<title>Page not found</title>").replace("</head>", '<meta name="robots" content="noindex"></head>'), notFound.html));

const origin = siteOrigin(config);
const pages = await readBuiltPages({ publicDir, routes: siteFacts.routes, origin });
for (const [name, text] of Object.entries(buildAiReadableFiles({ config, content, siteFacts, pages, buildDate: today }))) {
  const file = resolve(publicDir, `.${name}`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}
const { contact, availableUnits, reviews } = siteFacts.paths;
await writeFile(resolve(root, "web/dist/legacy-redirects.json"), JSON.stringify(siteFacts.redirects, null, 2));
await writeFile(resolve(publicDir, "availability-seed.json"), JSON.stringify({ adapter: "selected-content-seed", propertySlug: config.property.slug, floorPlans: content.floorPlans }, null, 2));
await writeFile(buildInfoPath, JSON.stringify({ buildDate: today, sourceDigest: sourceDigest({ config, content }), origin, apiOrigin: process.env.VITE_API_URL || origin, contactPath: contact, unitsPath: availableUnits, reviewsPath: reviews ?? null, livePaths: livePagePaths(siteFacts.routes), preview: siteFacts.preview, timezone: config.nap.timezone, rentDisclosures: siteFacts.rentDisclosures, floorPlansPath: siteFacts.paths.floorPlans, feesPath: siteFacts.paths.fees ?? null, feesPending: siteFacts.feesPending }, null, 2));
run(process.execPath, [resolve(root, "web/scripts/write-build-id.mjs")], process.env);
process.stdout.write(`prerendered ${pages.length} selected routes with their AI-readable files\n`);

for (const check of ["check-city-rules.mjs", "check-ai-readable.mjs", "check-built-site.mjs"]) run(process.execPath, [resolve(root, "scripts", check)], { ...process.env, PROPERTY_CONFIG_PATH: configPath });
// Last: compressed copies are made from the files exactly as they will be served.
run(process.execPath, [resolve(root, "web/scripts/precompress.mjs")], process.env);
