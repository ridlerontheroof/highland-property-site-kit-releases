// IndexNow integration: tell Bing/Copilot (and other IndexNow-participating
// engines) the moment availability-relevant pages change, instead of waiting
// for a recrawl.
//
// PROPERTY CONFIG: INDEXNOW_KEY (generate one at https://www.indexnow.org/) and
// SITE_URL. Page addresses come from the site's route table.
//
// After replacing INDEXNOW_KEY, also create public/<KEY>.txt in the web
// artifact containing only the key on one line (the indexnow.test.ts guard
// asserts the two are in sync).
import type { AvailabilityPayload } from "./appfolio";
import { sitePath, sitePaths } from "./siteRoutes";

// PROPERTY CONFIG: generate a property key at https://www.indexnow.org/
// and host it at https://www.yourdomain.com/<key>.txt
// Then set the INDEXNOW_KEY env var.
const _INDEXNOW_KEY = process.env.INDEXNOW_KEY?.trim() || "";
if (!_INDEXNOW_KEY && process.env.NODE_ENV === "production") {
  throw new Error(
    "INDEXNOW_KEY env var is required but not set. " +
    "Generate a key at https://www.indexnow.org/, host <key>.txt at your domain root, " +
    "and set this env var to that key string.",
  );
}
export const INDEXNOW_KEY = _INDEXNOW_KEY;

// Read canonical www URL from SITE_URL env var (property-config identity.canonicalOrigin).
const _SITE_URL = process.env.SITE_URL?.trim();
if (!_SITE_URL) {
  throw new Error(
    "SITE_URL env var is required but not set. " +
    "Set it to your canonical www origin (identity.canonicalOrigin from property-config.json).",
  );
}
export const SITE_URL = _SITE_URL;

const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

/** Pages whose content is driven by the availability feed. */
export const availabilityUrls = () => [...new Set([sitePath("home"), sitePath("availableUnits"), sitePath("floorPlans")])].map((path) => `${SITE_URL}${path}`);

/** Every public page, submitted once per publish so engines learn about each one promptly. */
export const coreUrls = () => sitePaths().map((path) => `${SITE_URL}${path}`);

type MinimalLog = {
  info: (o: object, msg: string) => void;
  warn: (o: object, msg: string) => void;
};

const noopLog: MinimalLog = { info: () => {}, warn: () => {} };

/**
 * Submit URLs to IndexNow. Never throws — indexing pings are best-effort and
 * must not disturb the availability pipeline. Returns true when the endpoint
 * accepted the submission.
 */
export async function pingIndexNow(urls: string[], log: MinimalLog = noopLog): Promise<boolean> {
  if (urls.length === 0) return false;
  if (!INDEXNOW_KEY) {
    log.warn({ urls }, "IndexNow submission skipped outside production: INDEXNOW_KEY is not configured");
    return false;
  }
  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(SITE_URL).host,
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList: urls,
      }),
    });
    if (res.ok || res.status === 202) {
      log.info({ urls, status: res.status }, "IndexNow submission accepted");
      return true;
    }
    log.warn({ urls, status: res.status }, "IndexNow submission rejected");
    return false;
  } catch (err) {
    log.warn({ err, urls }, "IndexNow submission failed");
    return false;
  }
}

/**
 * Stable inventory fingerprint: unit id + rent + available date. New units,
 * rented (disappeared) units, and re-priced or re-dated units all change it;
 * photo/description churn does not.
 */
export function inventoryFingerprint(payload: AvailabilityPayload): string {
  return payload.units
    .map((u) => `${u.unit}|${u.rent ?? ""}|${u.availableOn ?? ""}`)
    .sort()
    .join("\n");
}

/**
 * True when the two snapshots differ in inventory terms (units added,
 * removed, re-priced, or re-dated).
 */
export function inventoryChanged(
  prev: AvailabilityPayload | null,
  next: AvailabilityPayload,
): boolean {
  if (!prev) return false;
  return inventoryFingerprint(prev) !== inventoryFingerprint(next);
}

/**
 * Fire-and-forget IndexNow ping for an availability change. Skipped outside
 * production so dev/test refreshes never spam the endpoint.
 */
export function notifyAvailabilityChanged(log: MinimalLog = noopLog): void {
  if (process.env.NODE_ENV !== "production") return;
  void pingIndexNow(availabilityUrls(), log);
}

/** One-shot per process: submit the sitemap's key URLs after a publish. */
let corePingDone = false;

export function submitCoreUrlsOnce(log: MinimalLog = noopLog): void {
  if (corePingDone || process.env.NODE_ENV !== "production") return;
  corePingDone = true;
  void pingIndexNow(coreUrls(), log);
}

/** Test-only: reset the one-shot latch. */
export function resetIndexNowForTests(): void {
  corePingDone = false;
}
