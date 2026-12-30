// Both spellings of the address (with and without www) must point at this app.
// It moves visitors to the main one with their whole query, so the visit
// source, campaign and ad click ID survive. A registrar's domain forwarding
// drops them, so it must not be used.

const bare = (host) => String(host ?? '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');

/**
 * Where to send a request that came to the other spelling, or null to answer it here.
 * `hostname` is the address the visitor used, as the proxy reports it. `host` is the
 * raw Host header: if either names the main address, nothing is moved, so there is no loop.
 */
export function canonicalRedirect({ origin, hostname, host, url }) {
  const main = new URL(origin).hostname;
  const other = main.startsWith('www.') ? main.slice(4) : `www.${main}`;
  if (bare(hostname) !== other || bare(host) === main) return null;
  // Only a path is taken from the request, never another site's address.
  return origin.replace(/\/$/, '') + (/^\/(?![/\\])/.test(url) ? url : '/');
}
