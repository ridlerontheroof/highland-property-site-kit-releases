const id = process.argv[2];
const base = process.env.SITE_URL?.replace(/\/$/, "");
if (!base) throw new Error("SITE_URL is required");
if (id === "leads.bot-guard") {
  const api = (process.env.API_SERVER_URL || base).replace(/\/$/, "");
  const response = await fetch(`${api}/api/leads`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ xh_note: "kit-deterministic-bot", elapsedMs: 1 }) });
  const data = await response.json();
  if (response.status !== 201 || data.id !== 0 || data.email !== "") throw new Error("bot fake-201 contract failed");
} else if (id === "ops.postpublish-watch") {
  const response = await fetch(`${base}/build-id.json`, { signal: AbortSignal.timeout(10000) });
  const { buildId } = response.ok ? await response.json() : {};
  if (!response.ok || !buildId) throw new Error("finite build-id check failed");
  const sitemap = await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(10000) });
  if (!sitemap.ok || !(await sitemap.text()).includes("<urlset")) throw new Error("finite sitemap/IndexNow input check failed");
} else if (id === "appfolio.feed-health") {
  const api = (process.env.API_SERVER_URL || base).replace(/\/$/, "");
  const response = await fetch(`${api}/api/availability`, { signal: AbortSignal.timeout(20000) });
  const { units, updatedAt } = response.ok ? await response.json() : {};
  if (!response.ok) throw new Error(`availability returned ${response.status}`);
  const age = Date.now() - Date.parse(updatedAt);
  if (!Array.isArray(units) || !(age < 2 * 60 * 60 * 1000)) throw new Error("the availability list is missing or more than 2 hours old");
} else {
  throw new Error(`No dedicated online contract: ${id}`);
}
process.stdout.write(`finite online contract passed: ${id}\n`);