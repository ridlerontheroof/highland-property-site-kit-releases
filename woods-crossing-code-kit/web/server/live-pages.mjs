// Serves the pages that list apartments with the live list already in the HTML.
//
// One list is read at a time and kept for a few seconds, so a busy page does
// not call the availability API once per visitor, and an outage does not make
// every visitor wait. When the list cannot be read, the page says so. It never
// shows an old list.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fetchInventory } from '../../lib/ai-readable/live.mjs';
import { refillPage } from '../../lib/live-pages.mjs';

/** VITE_API_URL can be a full address or, behind a proxy, just "/". */
export function resolveApiOrigin(buildInfo) {
  return new URL(process.env.VITE_API_URL || buildInfo.apiOrigin, buildInfo.origin).href;
}

export function createInventorySource({ apiOrigin, fetchImpl = fetch, now = Date.now, keepMs = 10_000, timeoutMs = 2500 }) {
  let saved = null, pending = null;
  return function readInventory() {
    if (saved && now() - saved.at < keepMs) return Promise.resolve(saved.inventory);
    pending ??= fetchInventory(apiOrigin, { fetchImpl, timeoutMs })
      .then((inventory) => { saved = { inventory, at: now() }; return inventory; })
      .finally(() => { pending = null; });
    return pending;
  };
}

/** `render` comes from the server bundle that the build made next to the public folder. */
export async function loadRenderer(publicDir) {
  const { render } = await import(pathToFileURL(path.resolve(publicDir, '..', 'server', 'entry-server.js')).href);
  return render;
}

export function createLivePages({ publicDir, buildInfo, render, readInventory }) {
  const paths = new Set(buildInfo.livePaths);

  return {
    has: (urlPath) => paths.has(urlPath),
    async handle(req, res, urlPath) {
      const inventory = await readInventory();
      const built = fs.readFileSync(path.join(publicDir, urlPath, 'index.html'), 'utf8');
      const { html } = await render(urlPath, inventory);
      res.set('Content-Type', 'text/html; charset=utf-8');
      // Never stored, so no cache can show an apartment after it is rented.
      res.set('Cache-Control', 'no-store');
      if (inventory) res.set('X-Inventory-Updated-At', inventory.updatedAt);
      else res.set('X-Inventory-Apartments-Omitted', 'true');
      return res.send(refillPage(built, html, inventory));
    },
  };
}
