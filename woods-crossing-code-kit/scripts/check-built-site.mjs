/** Checks on the finished pages: no IDs in view, no test files, no held articles, no empty pages, no dead links, no sister property's terms. */
import { readdir, readFile } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import { JSDOM } from "jsdom";
import { builtHtmlPath } from "../lib/ai-readable/generate.mjs";
import { buildTagErrors } from "../lib/build-tag.mjs";
import { companyNameErrors } from "../lib/company/index.mjs";
import { rentInSearchErrors, structuredPriceErrors } from "../lib/prices/index.mjs";
import { internalRecordErrors } from "../lib/publishing/public-content.mjs";
import { findLeaks, heldArticles } from "../lib/publishing/index.mjs";
import { sourceTestFileErrors, testFileErrors } from "../lib/release-guards/test-files.mjs";
import { visibleIdErrors } from "../lib/release-guards/visible-ids.mjs";
import { keywordSplitErrors } from "../lib/seo/keyword-split.mjs";
import { directTagErrors } from "../lib/tracking/index.mjs";
import { accessibleNameErrors, leadSourceErrors, leftoverErrors, pageMetadataErrors } from "../lib/page-guards/index.mjs";
import { loadSelected, publicDir, root } from "./lib-selected-property.mjs";

const { config, allContent, content, today, siteFacts } = await loadSelected();
const draft = process.env.CONTENT_PHASE === "build";
const pages = await Promise.all(siteFacts.routes.map(async ({ path }) => ({ path, html: await readFile(builtHtmlPath(publicDir, path), "utf8") })));
const files = [];
for (const entry of await readdir(publicDir, { withFileTypes: true, recursive: true })) {
  if (!entry.isFile() || ![".html", ".js", ".md", ".txt", ".xml", ".json"].includes(extname(entry.name))) continue;
  const file = resolve(entry.parentPath, entry.name);
  files.push([`/${relative(publicDir, file)}`, await readFile(file, "utf8")]);
}

const styles = [];
for (const entry of await readdir(publicDir, { withFileTypes: true, recursive: true })) {
  const file = resolve(entry.parentPath, entry.name);
  if (entry.isFile() && entry.name.endsWith(".css")) styles.push([`/${relative(publicDir, file)}`, await readFile(file, "utf8")]);
}

const live = new Set([...siteFacts.routes.map((route) => route.path), ...files.map(([name]) => name)]);
const linkErrors = pages.flatMap(({ path, html }) => {
  const { document } = new JSDOM(html).window;
  return [...document.querySelectorAll("a[href]")].flatMap((link) => {
    const href = link.getAttribute("href");
    if (href === "#" || href === "") return [`${path} has a link that goes nowhere: "${link.textContent.trim()}"`];
    if (!href.startsWith("/")) return [];
    const [address, anchor] = href.split("#"), target = address.split("?")[0];
    if (!live.has(target)) return [`${path} links to ${href}, which is not a page`];
    if (!anchor) return [];
    return pages.find((page) => page.path === target)?.html.includes(`id="${anchor}"`) ? [] : [`${path} links to ${href}, but that page has no section "${anchor}"`];
  });
});
const emptyErrors = pages.filter(({ html }) => /data-empty-section/.test(html)).map(({ path }) => `${path} is published with nothing on it`);

const errors = [
  ...visibleIdErrors({ config, pages, allowConfirm: draft }),
  ...await testFileErrors({ config, content, publicDir }),
  ...await sourceTestFileErrors(root),
  ...findLeaks(heldArticles(allContent, today), files),
  ...internalRecordErrors(files),
  ...directTagErrors(files),
  ...keywordSplitErrors({ sisterProperties: config.seo.sisterProperties, pages }),
  ...structuredPriceErrors(pages), ...rentInSearchErrors(pages),
  ...companyNameErrors({ pages, files, legalPaths: ["privacy", "terms", "accessibility"].flatMap((key) => siteFacts.paths[key] ?? []) }),
  ...buildTagErrors(files), ...leadSourceErrors(pages),
  ...linkErrors, ...accessibleNameErrors(pages), ...(draft ? [] : [...emptyErrors, ...pageMetadataErrors(pages), ...leftoverErrors({ pages, files: files.filter(([name]) => /\.(?:md|txt|xml)$/.test(name)), styles })]),
];
if (errors.length) throw new Error(`check:built-site failed (${errors.length}):\n- ${[...new Set(errors)].join("\n- ")}`);
process.stdout.write(`built site checks passed: ${pages.length} pages, ${files.length} files\n`);
