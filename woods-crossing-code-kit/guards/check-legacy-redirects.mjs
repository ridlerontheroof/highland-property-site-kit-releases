#!/usr/bin/env node
// Checks that every old address on the live site sends visitors to its new page
// in one 301 step and keeps the query string (campaign and click IDs).
//
// Usage: node guards/check-legacy-redirects.mjs [https://www.example.com]
//   PROPERTY_CONFIG_PATH  the property config, which decides the old addresses
//   SITE_URL              the live site, unless it is given as an argument
//
// Exit codes: 0 every redirect works, 1 at least one is wrong, 2 the site did not answer.

import { pathToFileURL } from 'node:url';
import { loadSelected } from '../scripts/lib-selected-property.mjs';

export const EXIT = Object.freeze({ ok: 0, failed: 1, unknown: 2 });
const QUERY = 'utm_source=redirect-check';

/** The verdict as `{ code, problems }`, without touching the process. */
export async function checkRedirects({ base, redirects, fetchImpl = fetch }) {
  const get = (address) => fetchImpl(new URL(address, base), { redirect: 'manual', headers: { 'user-agent': 'redirect-check' }, signal: AbortSignal.timeout(15_000) });
  const problems = [];
  try {
    for (const [from, to] of Object.entries(redirects)) {
      const response = await get(`${from}?${QUERY}`);
      const location = new URL(response.headers.get('location') ?? '', base), target = new URL(to, base);
      if (response.status !== 301) { problems.push(`${from} answered ${response.status}, not 301`); continue; }
      if (location.origin !== target.origin || location.pathname !== target.pathname) { problems.push(`${from} goes to ${location.pathname}, not ${to}`); continue; }
      if (target.origin !== new URL(base).origin) continue;
      if (!location.search.includes(QUERY)) problems.push(`${from} drops the query string`);
      const page = await get(target);
      if (page.status !== 200) problems.push(`${from} goes to ${to}, which answered ${page.status}`);
    }
  } catch (error) {
    return { code: EXIT.unknown, problems: [...problems, `the site did not answer (${error.message})`] };
  }
  return { code: problems.length ? EXIT.failed : EXIT.ok, problems };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] ?? process.env.SITE_URL;
  if (!base) throw new Error('SITE_URL or a site address is required');
  const { redirects } = (await loadSelected()).siteFacts;
  const { code, problems } = await checkRedirects({ base, redirects });
  for (const problem of problems) console.error(`FAIL  ${problem}`);
  if (code === EXIT.ok) console.log(`PASS  ${Object.keys(redirects).length} old addresses redirect in one 301 step`);
  process.exitCode = code;
}
