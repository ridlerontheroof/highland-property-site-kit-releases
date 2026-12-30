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
import { apartmentAnswer, refillPage } from '../../lib/live-pages.mjs';
import { webServerHeaders } from '../../lib/web-server-key.mjs';

/** VITE_API_URL can be a full address or, behind a proxy, just "/". */
export function resolveApiOrigin(buildInfo) {
  return new URL(process.env.VITE_API_URL || buildInfo.apiOrigin, buildInfo.origin).href;
}

export function createInventorySource({ apiOrigin, fetchImpl = fetch, now = Date.now, keepMs = 10_000, timeoutMs = 3500 }) {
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

/** Asks the API about one apartment, which reads AppFolio again for it. */
export function createApartmentSource({ apiOrigin, fetchImpl = fetch, timeoutMs = 5000, now = Date.now, keepMs = 10_000 }) {
  // The API sees every page request as this one server, so answers are kept for a few seconds.
  const kept = new Map();
  const read = async (name) => {
    try {
      const response = await fetchImpl(new URL(`api/apartments/${encodeURIComponent(name)}`, apiOrigin.replace(/\/?$/, '/')), { headers: webServerHeaders(), signal: AbortSignal.timeout(timeoutMs) });
      const state = await response.json();
      return ['listed', 'not-listed', 'unknown'].includes(state?.state) ? state : { state: 'unavailable' };
    } catch {
      return { state: 'unavailable' };
    }
  };
  return function readApartment(name) {
    const saved = kept.get(name);
    if (saved && now() - saved.at < keepMs) return saved.answer;
    if (kept.size >= 500) kept.delete(kept.keys().next().value);
    const answer = read(name);
    kept.set(name, { answer, at: now() });
    return answer;
  };
}

/** The page of one apartment, drawn on each visit from the available apartments page. */
export function createApartmentPages({ publicDir, buildInfo, render, readApartment }) {
  return async function handle(req, res, urlPath, name, notFound) {
    const state = await readApartment(name);
    const answer = apartmentAnswer(state, buildInfo);
    res.set('Cache-Control', 'no-store');
    if (answer.status === 302) return res.redirect(302, answer.location + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
    if (answer.status === 404) return notFound();
    const built = fs.readFileSync(path.join(publicDir, buildInfo.unitsPath, 'index.html'), 'utf8');
    const { html, head } = await render(urlPath, undefined, { name, ...state });
    const page = built.replace(/<title>[\s\S]*<\/head>/, () => `${head}</head>`);
    res.status(answer.status).set('Content-Type', 'text/html; charset=utf-8');
    if (answer.status === 503) res.set('Retry-After', '300');
    return res.send(refillPage(page, html, { apartment: { name, ...state } }));
  };
}
