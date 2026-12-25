/**
 * The web server draws apartment pages, so the API would count every visitor as
 * that one server. With WEB_SERVER_KEY set to the same long random value on
 * both, the API knows the web server's calls and leaves the per-visitor limit
 * to the web server, which sees the visitor.
 */
import { timingSafeEqual } from "node:crypto";

export const WEB_SERVER_HEADER = "x-web-server-key";
/** Shorter values are ignored, so a weak key opens nothing. */
const usable = (key) => typeof key === "string" && key.length >= 32;

export function fromWebServer(sent, key = process.env.WEB_SERVER_KEY) {
  if (!usable(key) || typeof sent !== "string") return false;
  const given = Buffer.from(sent), wanted = Buffer.from(key);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export const webServerHeaders = (key = process.env.WEB_SERVER_KEY) => (usable(key) ? { [WEB_SERVER_HEADER]: key } : {});
