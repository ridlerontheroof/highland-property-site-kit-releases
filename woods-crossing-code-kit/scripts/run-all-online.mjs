import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
if (!process.env.SITE_URL) throw new Error("SITE_URL is required for prepublish:online");
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
// "head.per-url" runs the acceptance check, which also covers the page data, accessibility, redirect, article and 404 guards.
for (const id of ["head.per-url", "leads.bot-guard", "appfolio.feed-health", "ops.postpublish-watch"]) {
  execFileSync(process.execPath, [resolve(root, "scripts/run-baseline-guard.mjs"), id], { cwd: root, env: { ...process.env, KIT_GUARD_MODE: "online" }, stdio: "inherit" });
}
