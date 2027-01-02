// validateEnv MUST be the first import so its module-level side effect runs
// before appfolio, mailer, indexnow, and leadSource are evaluated. In
// CJS-compiled output `require()` calls execute synchronously in declaration
// order, which makes this ordering guarantee reliable.
import "./lib/validateEnv";

import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import rateLimit from "express-rate-limit";
import { fromWebServer, WEB_SERVER_HEADER } from "../../lib/web-server-key.mjs";
import { PROXY_CHECK_PATH, proxyCheckHandler } from "../../lib/proxy-check.mjs";
import router from "./routes";
import { logger } from "./lib/logger";

/**
 * Resolve the CORS origin from the environment.
 *
 * Set ALLOWED_ORIGIN env var to your web app's deployed HTTPS origin, e.g.
 * "https://www.example-property.invalid". Maps to property-config identity.canonicalOrigin.
 *
 * A wildcard ("*") or any non-HTTPS/malformed value is rejected outright.
 * In production there is no hard-coded fallback — a missing ALLOWED_ORIGIN is a
 * misconfiguration caught by validateEnv() above. In non-production, falls
 * back to "*" so local dev can start without every env var configured
 * (validateEnv already logged the warning).
 */
function resolveAllowedOrigin(): string {
  const raw = process.env.ALLOWED_ORIGIN;
  const isProduction = process.env.NODE_ENV === "production";

  if (!raw || raw.trim() === "") {
    if (!isProduction) return "*";
    // Production: validateEnv() already threw above; this branch is
    // unreachable, but kept for defence-in-depth.
    throw new Error(
      "ALLOWED_ORIGIN env var is required but not set. " +
      "Set it to your web artifact's deployed HTTPS origin (identity.canonicalOrigin from property-config.json).",
    );
  }

  const value = raw.trim();
  if (value === "*") throw new Error('ALLOWED_ORIGIN must not be "*"');
  let parsed: URL;
  try { parsed = new URL(value); } catch {
    throw new Error(`ALLOWED_ORIGIN is not a valid URL: "${raw}"`);
  }
  if (parsed.protocol !== "https:") throw new Error(`ALLOWED_ORIGIN must use https://: "${raw}"`);
  if (parsed.pathname !== "/" || parsed.search !== "" || parsed.hash !== "") {
    throw new Error(`ALLOWED_ORIGIN must be a bare origin without path/query/fragment: "${raw}"`);
  }
  return parsed.origin;
}

const allowedOrigin = resolveAllowedOrigin();

export const API_LIMIT_PER_MINUTE = 300;

const app: Express = express();

// Trust Replit's proxy chain. The platform adds multiple internal hops, so
// trusting private/loopback CIDRs is correct; a numeric hop count would
// collapse all visitors to 127.0.0.1 (seen in production, breaks rate limits).
app.set("trust proxy", [
  "loopback",    // 127.0.0.0/8, ::1
  "linklocal",   // 169.254.0.0/16, fe80::/10
  "uniquelocal", // fc00::/7
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
]);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) { return { id: req.id, method: req.method, url: req.url?.split("?")[0] }; },
      res(res) { return { statusCode: res.statusCode }; },
    },
  }),
);
app.use(cors({ origin: allowedOrigin, methods: ["GET", "POST"] }));
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: false, limit: "16kb" }));
app.get(`/api${PROXY_CHECK_PATH}`, proxyCheckHandler);
// A ceiling for one address across the whole API. The routes that write have their own, lower limits.
app.use("/api", rateLimit({ windowMs: 60_000, max: API_LIMIT_PER_MINUTE, skip: (req) => req.method === "GET" && fromWebServer(req.headers[WEB_SERVER_HEADER]), standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests. Please try again in a minute." } }), router);

export default app;
