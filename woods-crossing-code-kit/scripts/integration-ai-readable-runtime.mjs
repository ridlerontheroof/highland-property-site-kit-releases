// Runs the shipped static server against the selected build and a stand-in
// availability API, and checks how the AI-readable files are delivered.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { LIVE_HEADING } from "../lib/ai-readable/live.mjs";
import { publicDir, root } from "./lib-selected-property.mjs";

const updatedAt = "2030-01-02T03:04:05.000Z", unit = "ACCEPTANCE-UNIT-7F91";
let payload = { updatedAt, units: [{ unit, bedrooms: 1, bathrooms: 1, sqft: 700, rent: 2345, availableOn: "2030-04-05" }] };
const api = createServer((req, res) => {
  if (req.url !== "/api/availability" || !payload) { res.statusCode = 503; return res.end(); }
  res.setHeader("content-type", "application/json");
  return res.end(JSON.stringify(payload));
});
await new Promise((done) => api.listen(4541, "127.0.0.1", done));
const site = spawn(process.execPath, [resolve(root, "web/server/index.mjs")], { cwd: root, env: { ...process.env, NODE_ENV: "production", PORT: "4540", VITE_API_URL: "http://127.0.0.1:4541" }, stdio: "ignore" });
const get = async (path, options = {}) => {
  for (let i = 0; i < 80; i++) {
    try { return await fetch(`http://127.0.0.1:4540${path}`, { redirect: "manual", ...options }); } catch { await new Promise((done) => setTimeout(done, 50)); }
  }
  throw new Error(`static server timeout: ${path}`);
};
const header = (response, name) => response.headers.get(name);

try {
  for (const file of ["/llms.txt", "/llms-full.txt"]) {
    payload = { updatedAt, units: [{ unit, bedrooms: 1, bathrooms: 1, sqft: 700, rent: 2345, availableOn: "2030-04-05" }] };
    const live = await get(file), text = await live.text();
    assert.equal(live.status, 200);
    assert.equal(header(live, "content-type"), "text/plain; charset=utf-8");
    assert.equal(header(live, "cache-control"), "no-store");
    assert.equal(header(live, "x-robots-tag"), "index, follow");
    assert.equal(header(live, "x-inventory-updated-at"), updatedAt);
    assert.equal(header(live, "x-inventory-apartments-omitted"), null);
    assert.ok(text.includes(LIVE_HEADING) && text.includes(unit) && text.includes("$2,345* per month"));
    assert.equal(text.split("*Prices checked on January 1, 2030").length, 2, `${file} has one price footnote`);

    payload = { updatedAt, units: [] };
    assert.ok(!(await (await get(file)).text()).includes(unit), "a rented apartment must leave the file at once");

    payload = null;
    const outage = await get(file);
    assert.equal(outage.status, 200);
    assert.equal(header(outage, "x-inventory-apartments-omitted"), "true");
    assert.equal(header(outage, "x-inventory-updated-at"), null);
    assert.match(await outage.text(), /temporarily unavailable/);
  }

  const agents = await get("/AGENTS.md");
  assert.equal(agents.status, 200);
  assert.equal(header(agents, "content-type"), "text/markdown; charset=utf-8");
  assert.equal(header(agents, "x-robots-tag"), "noindex, follow");
  for (const [from, to] of [["/AGENTS.txt", "/AGENTS.md"], ["/agents.md", "/AGENTS.md"], ["/llms.txt.gz", "/llms.txt"], ["/llms-full.txt.br", "/llms-full.txt"], ["/fees.md.br", "/fees.md"]]) {
    const moved = await get(from);
    assert.equal(moved.status, 301, from);
    assert.equal(header(moved, "location"), to);
  }

  const sitemap = await (await get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  assert.ok(paths.includes("/fees") && paths.includes("/pet-policy"));
  for (const path of paths) {
    const twin = path === "/" ? "/index.md" : `${path}.md`;
    const page = await get(path), direct = await get(twin), negotiated = await get(path, { headers: { accept: "text/markdown" } });
    assert.equal(header(page, "x-robots-tag"), null, path);
    const expected = await readFile(resolve(publicDir, `.${twin}`), "utf8");
    for (const response of [direct, negotiated]) {
      assert.equal(response.status, 200, twin);
      assert.equal(header(response, "content-type"), "text/markdown; charset=utf-8");
      assert.equal(header(response, "x-robots-tag"), "noindex, follow");
      assert.match(header(response, "vary"), /\bAccept\b(?!-)/);
      assert.equal(await response.text(), expected, twin);
    }
  }
  assert.match(await (await get("/robots.txt")).text(), /User-agent: ClaudeBot\nAllow: \//);
  assert.ok((await stat(resolve(publicDir, "404.html"))).size > 0);
  assert.equal((await get("/not-a-page.md")).status, 404);
  process.stdout.write(`AI-readable runtime acceptance passed: ${paths.length} pages with Markdown copies, live and outage responses\n`);
} finally {
  site.kill("SIGTERM");
  api.close();
}
