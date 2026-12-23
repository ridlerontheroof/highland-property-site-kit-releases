// Delivery of /llms.txt and /llms-full.txt with live apartments (STD-2026-7).
//
// The build writes the reviewed facts. This handler adds the live apartment
// list on every request, so the files never carry an old list. When the
// availability API cannot be read, the file says so and is still served.

import fs from 'node:fs';
import path from 'node:path';
import { fetchInventory, insertLiveSection, renderLiveSection } from '../../lib/ai-readable/live.mjs';
import { resolveApiOrigin } from './live-pages.mjs';

/** One address for each file: other spellings and compressed names redirect to it. */
export function resolveAlias(urlPath) {
  if (/^\/agents\.(?:md|txt)$/i.test(urlPath) && urlPath !== '/AGENTS.md') return '/AGENTS.md';
  const compressed = /^(\/(?:llms|llms-full)\.txt|\/.+\.md)\.(?:br|gz)$/.exec(urlPath);
  return compressed ? compressed[1] : null;
}

export function createLlmsHandler({ publicDir, fetchImpl = fetch }) {
  let buildInfo = null;
  try {
    buildInfo = JSON.parse(fs.readFileSync(path.resolve(publicDir, '..', 'build-info.json'), 'utf8'));
  } catch (error) {
    console.error(`Warning: no build-info.json (${error.code ?? error.message}); live apartments are unavailable in the llms files`);
  }
  const apiOrigin = buildInfo && resolveApiOrigin(buildInfo);

  return async function handleLlms(req, res, urlPath, notFound) {
    const file = path.join(publicDir, urlPath);
    if (!buildInfo || !fs.existsSync(file)) return notFound();
    const inventory = await fetchInventory(apiOrigin, { fetchImpl });
    const body = insertLiveSection(fs.readFileSync(file, 'utf8'), renderLiveSection(inventory, buildInfo));
    res.set('Content-Type', 'text/plain; charset=utf-8');
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', buildInfo.preview ? 'noindex, nofollow' : 'index, follow');
    if (inventory) res.set('X-Inventory-Updated-At', inventory.updatedAt);
    else res.set('X-Inventory-Apartments-Omitted', 'true');
    return res.send(body);
  };
}
