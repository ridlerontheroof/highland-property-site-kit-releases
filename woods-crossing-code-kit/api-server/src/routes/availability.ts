import { Router, type IRouter, type Response } from "express";
import { fetchAvailability, unitsKnownWith, unitsWithUnreadMedia, type AvailabilityPayload, type AvailableUnit } from "../lib/appfolio";
import { isTourUnitRequest } from "../lib/tourUnit";
import { liveRun } from "../lib/runMode";
import { failureCategory } from "../lib/availabilityBudget";
import { carryUnreadMedia } from "../lib/mediaCarry";
import { sendSeedStaleAlert } from "../lib/email";
import bakedSeed from "../data/availabilitySeed.json";
import rateLimit from "express-rate-limit";
import { fromWebServer, WEB_SERVER_HEADER } from "../../../lib/web-server-key.mjs";
import { LIST_MAX_AGE_MS } from "../../../lib/inventory-limits.mjs";
import { inventoryChanged, notifyAvailabilityChanged } from "../lib/indexnow";
import { logger } from "../lib/logger";
import { getAvailabilityFixture } from "../lib/availabilityFixture";
import { claimFlag, hasFlag } from "../lib/siteFlags";
import { forSite, isTestListing } from "../lib/testListing";

const router: IRouter = Router();

/**
 * GET /availability — live available units from the AppFolio Unit Vacancy
 * report, proxied server-side so the Reports API credentials never reach the
 * browser.
 *
 * Responses are cached in memory for five minutes (AppFolio rate-limits to 7
 * requests per 15 seconds, so refreshes must never be per-visitor). If a
 * refresh fails we keep serving the last good snapshot for up to four hours.
 * After that, or when nothing has ever been fetched, the endpoint returns 503
 * and the web app says that the list is not available right now.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
/** How long visitors may browse the last good list while refreshes fail. */
export const BROWSING_GRACE_MS = LIST_MAX_AGE_MS;
/** How long a visitor waits on a first fetch before being told to try again. */
export const COLD_REQUEST_CAP_MS = 700;
const OPEN_WAIT_MS = 3000;
const WARM_INTERVAL_MS = CACHE_TTL_MS - 30 * 1000;

// Build-time baked seed: last-known availability committed into the bundle so
// a cold-started autoscale instance can answer instantly while the first live
// AppFolio fetch completes. A seed is a last good list, so it has the same
// four hour limit. Only a seed older than two days raises an alert.
const SEED_MAX_AGE_MS = BROWSING_GRACE_MS;
const SEED_ALERT_AGE_HOURS = 48;
/** Opening one apartment asks AppFolio again, at most this often. */
const OPEN_REFRESH_MS = 60 * 1000;

/** Interim prices are retired for good by the first real listing (KP-49). */
let firstListingSeen = false;
async function noteFirstListing(payload: AvailabilityPayload): Promise<void> {
  if (firstListingSeen || !process.env.DATABASE_URL || !payload.units.some((unit) => !cached?.unconfirmed?.has(unit.unit) && !isTestListing(unit))) return;
  await claimFlag("first-listing");
  firstListingSeen = true;
}

/** Undefined when the database cannot say, and then no interim price is shown. */
async function interimRetired(): Promise<boolean | undefined> {
  if (firstListingSeen) return true;
  if (!process.env.DATABASE_URL) return undefined;
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<undefined>((resolve) => { timer = setTimeout(() => resolve(undefined), 500); });
  try {
    return await Promise.race([hasFlag("first-listing"), late]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

let cached: { payload: AvailabilityPayload; fetchedAt: number; unconfirmed?: ReadonlySet<string> } | null = null;
let known: { units: ReadonlySet<string>; readAt: number } | null = null;
let lastAttemptAt = 0;
let inflight: Promise<AvailabilityPayload> | null = null;
let mediaReadAt = new Map<string, number>();

export type BakedSeedStatus = "used" | "stale" | "invalid" | "superseded" | "unevaluated";

export interface BakedSeedHealth {
  status: BakedSeedStatus;
  seedUpdatedAt: string | null;
  seedAgeHours: number | null;
  maxAgeHours: number;
}

let seedHealth: BakedSeedHealth = {
  status: "unevaluated",
  seedUpdatedAt: null,
  seedAgeHours: null,
  maxAgeHours: SEED_MAX_AGE_MS / (60 * 60 * 1000),
};

export function getBakedSeedHealth(): BakedSeedHealth {
  return seedHealth;
}

export function seedCacheFromBakedSnapshot(now = Date.now()): boolean {
  const maxAgeHours = SEED_MAX_AGE_MS / (60 * 60 * 1000);
  if (cached) {
    seedHealth = { status: "superseded", seedUpdatedAt: null, seedAgeHours: null, maxAgeHours };
    return false;
  }
  const seed = bakedSeed as unknown as AvailabilityPayload;
  if (!seed || !Array.isArray(seed.units) || typeof seed.updatedAt !== "string") {
    seedHealth = { status: "invalid", seedUpdatedAt: null, seedAgeHours: null, maxAgeHours };
    return false;
  }
  const updatedAt = Date.parse(seed.updatedAt);
  if (!Number.isFinite(updatedAt) || updatedAt > now) {
    seedHealth = { status: "invalid", seedUpdatedAt: null, seedAgeHours: null, maxAgeHours };
    return false;
  }
  const seedAgeHours = Math.floor((now - updatedAt) / (60 * 60 * 1000));
  if (now - updatedAt > SEED_MAX_AGE_MS) {
    seedHealth = { status: "stale", seedUpdatedAt: seed.updatedAt, seedAgeHours, maxAgeHours };
    return false;
  }
  seedHealth = { status: "used", seedUpdatedAt: seed.updatedAt, seedAgeHours, maxAgeHours };
  cached = { payload: seed, fetchedAt: updatedAt };
  mediaReadAt = new Map(seed.units.map((unit) => [unit.unit, updatedAt]));
  return true;
}

export function resetAvailabilityCacheForTests(): void {
  cached = null;
  inflight = null;
  mediaReadAt = new Map();
  staleSeedAlertSent = false;
  firstListingSeen = false;
  known = null;
  lastAttemptAt = 0;
  seedHealth = {
    status: "unevaluated",
    seedUpdatedAt: null,
    seedAgeHours: null,
    maxAgeHours: SEED_MAX_AGE_MS / (60 * 60 * 1000),
  };
}

let staleSeedAlertSent = false;

export async function alertIfSeedStale(
  log: { warn: (o: object, msg: string) => void } = { warn: () => {} },
): Promise<void> {
  if (seedHealth.status !== "stale" || (seedHealth.seedAgeHours ?? 0) < SEED_ALERT_AGE_HOURS || staleSeedAlertSent) return;
  staleSeedAlertSent = true;
  log.warn(
    { seedUpdatedAt: seedHealth.seedUpdatedAt, seedAgeHours: seedHealth.seedAgeHours },
    "Baked availability seed is stale — cold starts will wait on the first live AppFolio fetch",
  );
  try {
    await sendSeedStaleAlert(seedHealth);
  } catch (err) {
    log.warn({ err }, "Failed to send stale-seed alert email");
  }
}

async function refreshAvailability(
  clientId: string,
  clientSecret: string,
): Promise<AvailabilityPayload> {
  inflight ??= (async () => {
    lastAttemptAt = Date.now();
    const fetched = await fetchAvailability(clientId, clientSecret, cached?.unconfirmed);
    const previous = cached?.payload ?? null;
    const { payload, readAt, carried } = carryUnreadMedia(fetched, previous, mediaReadAt, Date.now());
    if (carried.length > 0) logger.warn({ units: carried }, "Kept the last good photos for homes whose listing page could not be read");
    mediaReadAt = readAt;
    const unconfirmed = new Set([...unitsWithUnreadMedia(fetched)].filter((unit) => !carried.includes(unit)));
    cached = { payload, fetchedAt: Date.now(), unconfirmed };
    const names = unitsKnownWith(fetched);
    if (names) known = { units: names, readAt: Date.now() };
    if (inventoryChanged(previous, payload)) notifyAvailabilityChanged(logger);
    void noteFirstListing(payload).catch((err) => logger.warn({ err }, "The first listing could not be recorded"));
    return payload;
  })().finally(() => { inflight = null; });
  return inflight;
}

export function startAvailabilityCacheWarmer(
  log: { info: (o: object, msg: string) => void; warn: (o: object, msg: string) => void } = {
    info: () => {},
    warn: () => {},
  },
): NodeJS.Timeout | null {
  if (getAvailabilityFixture()) return null;
  const clientId = process.env.APPFOLIO_CLIENT_ID;
  const clientSecret = process.env.APPFOLIO_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (seedCacheFromBakedSnapshot()) {
    log.info({}, "Availability cache seeded from baked build-time snapshot");
  } else {
    void alertIfSeedStale(log);
  }

  const warm = async (reason: string) => {
    try {
      await refreshAvailability(clientId, clientSecret);
      log.info({ reason }, "Availability cache warmed");
    } catch (err) {
      log.warn({ category: failureCategory(err), reason }, "Availability cache warm-up failed; keeping last good snapshot");
    }
  };

  void warm("startup");
  const timer = setInterval(() => void warm("interval"), WARM_INTERVAL_MS);
  timer.unref();
  return timer;
}

const age = () => (cached ? Date.now() - cached.fetchedAt : Infinity);
const visible = () => forSite(cached!.payload, cached!.unconfirmed);

/** The list other parts of the server may act on: never one older than four hours. */
export async function getAvailabilitySnapshot(): Promise<AvailabilityPayload | null> {
  const fixture = getAvailabilityFixture();
  if (fixture) return fixture;
  if (age() < BROWSING_GRACE_MS) return visible();
  const clientId = process.env.APPFOLIO_CLIENT_ID;
  const clientSecret = process.env.APPFOLIO_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  try {
    await refreshAvailability(clientId, clientSecret);
    return visible();
  } catch {
    return null;
  }
}

export type ApartmentState =
  | { state: "listed"; unit: AvailableUnit; updatedAt: string }
  | { state: "not-listed"; anyOpen: boolean }
  | { state: "unknown" }
  | { state: "unavailable" };

/** One apartment, read again when a visitor opens it. */
export async function apartmentState(name: string): Promise<ApartmentState> {
  if (isTourUnitRequest(name)) return { state: "unknown" };
  const fixture = getAvailabilityFixture();
  if (fixture) {
    const unit = fixture.units.find((entry) => entry.unit === name);
    return unit ? { state: "listed", unit, updatedAt: fixture.updatedAt } : { state: "unknown" };
  }
  const clientId = process.env.APPFOLIO_CLIENT_ID;
  const clientSecret = process.env.APPFOLIO_CLIENT_SECRET;
  if (!clientId || !clientSecret) return { state: "unavailable" };
  if (age() >= OPEN_REFRESH_MS && (inflight || Date.now() - lastAttemptAt >= OPEN_REFRESH_MS)) {
    const refresh = refreshAvailability(clientId, clientSecret);
    refresh.catch((err) => logger.warn({ category: failureCategory(err) }, "Availability refresh failed"));
    await withinCap(refresh, OPEN_WAIT_MS).catch(() => null);
  }
  if (age() >= BROWSING_GRACE_MS) return { state: "unavailable" };
  const list = visible();
  const unit = list.units.find((entry) => entry.unit === name);
  if (unit) return { state: "listed", unit, updatedAt: list.updatedAt };
  // Its title is not known yet, so it can be neither shown nor called unlisted.
  if (liveRun() && cached!.unconfirmed?.has(name)) return { state: "unavailable" };
  const names = known && Date.now() - known.readAt < BROWSING_GRACE_MS ? known.units : null;
  if (cached!.payload.units.some((entry) => entry.unit === name) || names?.has(name)) return { state: "not-listed", anyOpen: list.units.length > 0 };
  return names ? { state: "unknown" } : { state: "unavailable" };
}

async function sendSnapshot(res: Response, snapshot: AvailabilityPayload, freshness: "fresh" | "grace"): Promise<void> {
  const payload = forSite(snapshot, cached?.unconfirmed);
  // Every listing is still waiting for its title: that is not the same as nothing to rent.
  if (payload.units.length === 0 && snapshot.units.some((unit) => cached?.unconfirmed?.has(unit.unit))) {
    res.set("Retry-After", "5");
    sendUnavailable(res, { error: "Availability feed is warming up", pending: true });
    return;
  }
  const retired = payload.units.length === 0 ? await interimRetired() : undefined;
  const left = Math.max(0, Math.floor((BROWSING_GRACE_MS - age()) / 1000));
  const fresh = Math.min(30, left);
  res.set("Cache-Control", `public, max-age=${fresh}, stale-while-revalidate=${Math.min(300, left - fresh)}`);
  res.set("X-Availability-Freshness", freshness);
  res.json(retired === undefined ? payload : { ...payload, interimRetired: retired });
}

function sendUnavailable(res: Response, body: { error: string; pending?: true }): void {
  res.set("Cache-Control", "no-store").status(503).json(body);
}

/** The refreshed payload, or null when it takes longer than a visitor should wait. */
async function withinCap(refresh: Promise<AvailabilityPayload>, ms = COLD_REQUEST_CAP_MS): Promise<AvailabilityPayload | null> {
  let timer: NodeJS.Timeout | undefined;
  const cap = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  try {
    return await Promise.race([refresh, cap]);
  } finally {
    clearTimeout(timer);
  }
}

/** One visitor cannot keep asking about apartments. */
export const APARTMENT_LIMIT_PER_MINUTE = 60;
const apartmentLimiter = rateLimit({
  windowMs: 60_000,
  max: APARTMENT_LIMIT_PER_MINUTE,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again in a minute." },
  skip: (req) => fromWebServer(req.headers[WEB_SERVER_HEADER]),
});

router.get("/apartments/:unit", apartmentLimiter, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const name = String(req.params.unit);
  const result: ApartmentState = name.length <= 60 ? await apartmentState(name) : { state: "unknown" };
  res.status(result.state === "unavailable" ? 503 : result.state === "unknown" ? 404 : 200).json(result);
});

router.get("/availability", async (req, res) => {
  const fixture = getAvailabilityFixture();
  if (fixture) {
    res.json(fixture);
    return;
  }
  const clientId = process.env.APPFOLIO_CLIENT_ID;
  const clientSecret = process.env.APPFOLIO_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    sendUnavailable(res, { error: "Availability feed is not configured" });
    return;
  }

  const ageMs = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && ageMs < CACHE_TTL_MS) {
    await sendSnapshot(res, cached.payload, "fresh");
    return;
  }

  const refresh = refreshAvailability(clientId, clientSecret);
  // Also covers a refresh that fails after this response was sent.
  refresh.catch((err) => req.log.warn({ category: failureCategory(err) }, "Availability refresh failed"));
  if (cached && ageMs < BROWSING_GRACE_MS) {
    await sendSnapshot(res, cached.payload, "grace");
    return;
  }

  try {
    const payload = await withinCap(refresh);
    if (payload) {
      await sendSnapshot(res, payload, "fresh");
      return;
    }
    res.set("Retry-After", "5");
    sendUnavailable(res, { error: "Availability feed is warming up", pending: true });
  } catch {
    sendUnavailable(res, { error: "Availability feed is temporarily unavailable" });
  }
});

export default router;
