/** Asks a published site what it sees of this computer: `pnpm check:proxy https://www.example.com`. Nothing is stored. */
import { FALSE_ADDRESS, PROXY_CHECK_PATH, proxyCheckErrors } from "../lib/proxy-check.mjs";
import { webServerHeaders } from "../lib/web-server-key.mjs";

const [site] = process.argv.slice(2).filter((value) => value !== "--");
const main = new URL(site ?? "missing:");
if (main.protocol !== "https:") throw new Error("Give the address of the published site, such as https://www.example.com");
const key = webServerHeaders();
if (!Object.keys(key).length) throw new Error("Set WEB_SERVER_KEY to the value the site uses");

const other = main.hostname.startsWith("www.") ? main.hostname.slice(4) : `www.${main.hostname}`;
const answers = [];
for (const [name, sentTo, path] of [["Website", main.hostname, PROXY_CHECK_PATH], ["Website, other spelling", other, PROXY_CHECK_PATH], ["API", main.hostname, `/api${PROXY_CHECK_PATH}`]]) {
  for (const [kind, extra] of [["", {}], [" with a made-up address", { "x-forwarded-for": FALSE_ADDRESS }]]) {
    // A redirect is not followed, so the key never goes anywhere else.
    const response = await fetch(`https://${sentTo}${path}`, { headers: { ...key, ...extra }, redirect: "manual", signal: AbortSignal.timeout(15_000) });
    if (response.status !== 200) throw new Error(`${name} answered ${response.status} at https://${sentTo}${path}. Check WEB_SERVER_KEY and that this address points at the site.`);
    answers.push({ name: `${name}${kind}`, sentTo, ...await response.json() });
  }
}
console.table(answers);
const errors = proxyCheckErrors(answers);
if (errors.length) throw new Error(`check:proxy failed:\n- ${errors.join("\n- ")}`);
process.stdout.write("The server sees the visitor's own address and the name they used. Delete this output.\n");
