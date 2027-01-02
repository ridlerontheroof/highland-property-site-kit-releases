/**
 * What the published server sees of a visitor (owner decision, 2026-12-27).
 *
 * Limits for one visitor, and the move to the main address, both trust what the
 * hosting proxy says. The first site on a new setup checks it once with
 * `pnpm check:proxy`. The server answers only a request that carries
 * WEB_SERVER_KEY, describes that request alone and keeps nothing.
 */
import { isIP } from "node:net";
import { fromWebServer, WEB_SERVER_HEADER } from "./web-server-key.mjs";

export const PROXY_CHECK_PATH = "/healthz/proxy";
/** An address from the documentation range. No visitor has it. */
export const FALSE_ADDRESS = "198.51.100.7";

/** An Express handler. Without the key the address does not exist. */
export function proxyCheckHandler(req, res, next) {
  if (!fromWebServer(req.headers[WEB_SERVER_HEADER])) return next();
  res.set("Cache-Control", "no-store");
  return res.json({ address: req.ip, hostname: req.hostname, host: req.headers.host ?? null, forwardedHost: req.headers["x-forwarded-host"] ?? null, hops: req.ips.length });
}

const plain = (address) => String(address ?? "").replace(/^::ffff:/i, "");
function isPublic(address) {
  const value = plain(address);
  if (isIP(value) === 4) return !/^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(value);
  return isIP(value) === 6 && !/^(?:::1?$|f[cd]|fe[89ab])/i.test(value);
}

/** `answers`: one per request, with the name it was sent to. Returns what is wrong. */
export function proxyCheckErrors(answers) {
  const errors = answers.flatMap(({ name, sentTo, address, hostname }) => [
    ...(plain(address) === FALSE_ADDRESS ? [`${name}: the server believed an address that the visitor made up`]
      : !isPublic(address) ? [`${name}: the server sees the address ${address}, which is the proxy's and not the visitor's`] : []),
    ...(hostname !== sentTo ? [`${name}: the visitor used ${sentTo}, but the server sees ${hostname}`] : []),
  ]);
  return errors;
}
