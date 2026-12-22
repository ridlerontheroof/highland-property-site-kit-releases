import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { buildAiReadableFiles, builtHtmlPath, readBuiltPages, siteOrigin, sourceDigest } from "../lib/ai-readable/generate.mjs";
import { buildInfoPath, loadSelected, publicDir, root } from "./lib-selected-property.mjs";

if (!process.env.PROPERTY_CONFIG_PATH) throw new Error("PROPERTY_CONFIG_PATH is required for selected web build");
const configPath = resolve(root, process.env.PROPERTY_CONFIG_PATH);
const { config, content, siteFacts } = await loadSelected();
const run = (command, args, env) => execFileSync(command, args, { cwd: root, env, stdio: "inherit" });

for (const image of [...content.gallery, ...content.floorPlans.filter((plan) => plan.image).map((plan) => ({ src: plan.image }))]) {
  if (!image.src.startsWith("/") || image.src.includes("..")) throw new Error(`unsupported local image path: ${image.src}`);
  try { await readFile(resolve(root, `web/public${image.src}`)); } catch { throw new Error(`manifest-referenced local image is missing: ${image.src}`); }
}
run(process.execPath, [resolve(root, "scripts/generate-selected-property.mjs"), configPath], { ...process.env, CONTENT_PHASE: process.env.CONTENT_PHASE || "prelaunch" });

await rm(buildInfoPath, { force: true });
const env = { ...process.env, VITE_GA4_MEASUREMENT_ID: config.analytics.ga4MeasurementId, VITE_UTM_STORAGE_KEY: config.analytics.utmStorageKey };
const vite = ["--filter", "@highland/property-web", "exec", "vite", "build"];
run("pnpm", vite, env);
run("pnpm", [...vite, "--ssr", "src/entry-server.tsx", "--outDir", "dist/server"], env);

const { render } = await import(`${pathToFileURL(resolve(root, "web/dist/server/entry-server.js")).href}?v=${Date.now()}`);
const template = (await readFile(resolve(publicDir, "index.html"), "utf8"))
  .replace(/\s*<meta name="description"[^>]*>/g, "")
  .replace(/\s*<meta property="og:(?:title|description)"[^>]*>/g, "");
for (const { path } of siteFacts.routes) {
  const { head, html } = await render(path);
  const file = builtHtmlPath(publicDir, path);
  await mkdir(dirname(file), { recursive: true });
  // Function replacements keep "$" in fee amounts from being read as a pattern.
  await writeFile(file, template.replace(/<title>.*?<\/title>/s, "").replace("</head>", () => `${head}</head>`).replace('<div id="root"></div>', () => `<div id="root">${html}</div>`));
}
await writeFile(resolve(publicDir, "404.html"), template.replace("</head>", '<meta name="robots" content="noindex"></head>').replace('<div id="root"></div>', '<div id="root"><main><h1>Page not found</h1></main></div>'));

const origin = siteOrigin(config), buildDate = new Date().toISOString().slice(0, 10);
const pages = await readBuiltPages({ publicDir, routes: siteFacts.routes, origin });
for (const [name, text] of Object.entries(buildAiReadableFiles({ config, content, siteFacts, pages, buildDate }))) {
  const file = resolve(publicDir, `.${name}`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}
await writeFile(resolve(root, "web/dist/legacy-redirects.json"), JSON.stringify(Object.fromEntries(content.legacyRedirects.map((entry) => [entry.from, entry.to])), null, 2));
await writeFile(resolve(publicDir, "availability-seed.json"), JSON.stringify({ adapter: "selected-content-seed", propertySlug: config.property.slug, floorPlans: content.floorPlans }, null, 2));
await writeFile(buildInfoPath, JSON.stringify({ buildDate, sourceDigest: sourceDigest({ config, content }), origin, apiOrigin: process.env.VITE_API_URL || origin, rentDisclosures: siteFacts.rentDisclosures }, null, 2));
process.stdout.write(`prerendered ${pages.length} selected routes with their AI-readable files\n`);

for (const check of ["check-city-rules.mjs", "check-ai-readable.mjs"]) run(process.execPath, [resolve(root, "scripts", check)], { ...process.env, PROPERTY_CONFIG_PATH: configPath });
