import { Router, type IRouter, type Response } from "express";
import { fetchAvailability, unitsKnownWith, unitsWithUnreadMedia, type AvailabilityPayload, type AvailableUnit } from "../lib/appfolio";
import { isTourUnitRequest } from "../lib/tourUnit";
import { liveRun } from "../lib/runMode";
import { failureCategory } from "../lib/availabilityBudget";
import { carryUnreadMedia } from "../lib/mediaCarry";
import { sendListAtRiskAlert, sendListRecoveredAlert } from "../lib/email";
import { createListKeeper, RefreshNotDue } from "../lib/listKeeper";
import bakedSeed from "../data/availabilitySeed.json";
import rateLimit from "express-rate-limit";
import { fromWebServer, WEB_SERVER_HEADER } from "../../../lib/web-server-key.mjs";
import { LIST_MAX_AGE_MS } from "../../../lib/inventory-limits.mjs";
import { createHash } from "node:crypto";
import { inventoryFingerprint, notifyAvailabilityChanged } from "../lib/indexnow";
import { remindAboutRechecks } from "../lib/recheckReminder";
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
 * No timer reads AppFolio. A request that finds the list older than five
 * minutes starts one refresh (see listKeeper: one at a time across servers,
 * saved in the database). If a refresh fails the last good list is served for
 * up to four hours. After that, or when nothing has ever been fetched, the
 * endpoint returns 503 and the web app says that the list is not available.
 *
 * Visitors see a change at once. What follows from it (a redirect, a message to
 * search engines) waits for a second read that says the same, and so does the
 * list itself when most apartments are gone at once (owner, 2026-12-27).
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
/** How long visitors may browse the last good list while refreshes fail. */
export const BROWSING_GRACE_MS = LIST_MAX_AGE_MS;
/** How long a visitor with no usable list waits for a refresh. */
export const COLD_REQUEST_CAP_MS = 3000;
const OPEN_WAIT_MS = 3000;
/** How long the browser's refresh request may stay open, giving the refresh full power. */
const HOLD_MS = 25_000;
/** An alert goes out only when the list has an hour or less left. */
export const LIST_AT_RISK_MS = BROWSING_GRACE_MS - 60 * 60 * 1000;

// Build-time baked seed: last-known availability committed into the bundle,
// used when the database has nothing newer. A seed is a last good list, so it
// has the same four hour limit.
const SEED_MAX_AGE_MS = BROWSING_GRACE_MS;
/** Opening one apartment asks AppFolio again, at most this often. */
const OPEN_REFRESH_MS = 60 * 1000;

/** Interim prices are retired for good by the first real listing (KP-49). */
let firstListingSeen = false;
async function noteFirstListing(payload: AvailabilityPayload): Promise<void> {
  if (firstListingSeen || !process.env.DATABASE_URL || !payload.units.some((unit) => !unconfirmedUnits()?.has(unit.unit) && !isTestListing(unit))) return;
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

/** Everything one good read of AppFolio gives, saved together. */
interface ListState {
  payload: AvailabilityPayload;
  /** Homes whose listing title is not known yet. */
  unconfirmed: ReadonlySet<string>;
  known: { units: ReadonlySet<string>; readAt: number } | null;
  mediaReadAt: Map<string, number>;
  /** Homes that only the latest read misses. Their pages do not redirect yet. */
  justGone: ReadonlySet<string>;
  /** The list, as a fingerprint, that search engines were last told about. */
  announced: string;
}

const fingerprint = (payload: AvailabilityPayload) => createHash("sha256").update(inventoryFingerprint(payload)).digest("hex");

function goneFrom(previous: AvailabilityPayload, next: AvailabilityPayload): string[] {
  const left = new Set(next.units.map((unit) => unit.unit));
  return previous.units.map((unit) => unit.unit).filter((unit) => !left.has(unit));
}

/** Over half of the apartments, and at least five, gone at once. */
export const SUDDEN_DROP_MIN = 5;
function suddenDrop(previous: AvailabilityPayload, next: AvailabilityPayload): boolean {
  const gone = goneFrom(previous, next).length;
  return gone >= SUDDEN_DROP_MIN && gone * 2 > previous.units.length;
}

async function readList(previous: ListState | null): Promise<ListState> {
  const clientId = process.env.APPFOLIO_CLIENT_ID!, clientSecret = process.env.APPFOLIO_CLIENT_SECRET!;
  const fetched = await fetchAvailability(clientId, clientSecret, previous?.unconfirmed);
  const { payload, readAt, carried } = carryUnreadMedia(fetched, previous?.payload ?? null, previous?.mediaReadAt ?? new Map(), Date.now());
  if (carried.length > 0) logger.warn({ units: carried }, "Kept the last good photos for homes whose listing page could not be read");
  const unconfirmed = new Set([...unitsWithUnreadMedia(fetched)].filter((unit) => !carried.includes(unit)));
  const names = unitsKnownWith(fetched), before = previous?.payload;
  // Without the Unit Directory a home can look unlisted, so such a read can neither start nor confirm a sudden drop.
  if (!names && before && suddenDrop(before, payload)) throw new Error("Availability read incomplete: most apartments are gone and the Unit Directory could not be read");
  const now = fingerprint(payload);
  return {
    payload, unconfirmed, mediaReadAt: readAt, known: names ? { units: names, readAt: Date.now() } : previous?.known ?? null,
    justGone: new Set(before ? goneFrom(before, payload) : []),
    announced: !before || fingerprint(before) === now ? now : previous.announced,
  };
}

const keeper = createListKeeper<ListState>({
  read: readList,
  encode: (state) => JSON.stringify({ payload: state.payload, unconfirmed: [...state.unconfirmed], known: state.known && { units: [...state.known.units], readAt: state.known.readAt }, media: [...state.mediaReadAt], justGone: [...state.justGone], announced: state.announced }),
  decode: (text) => {
    const saved = JSON.parse(text);
    if (!Array.isArray(saved?.payload?.units)) return null;
    return { payload: saved.payload, unconfirmed: new Set(saved.unconfirmed), known: saved.known && { units: new Set(saved.known.units), readAt: saved.known.readAt }, mediaReadAt: new Map(saved.media), justGone: new Set(saved.justGone), announced: saved.announced ?? fingerprint(saved.payload) };
  },
  freshMs: CACHE_TTL_MS,
  warnMs: LIST_AT_RISK_MS,
  retryMs: OPEN_REFRESH_MS,
  leaseMs: 90_000,
  alerts: {
    atRisk: (info) => sendListAtRiskAlert("AppFolio could not be read. The website stops showing apartments 4 hours after the last good read.", info),
    recovered: (info) => sendListRecoveredAlert("AppFolio is being read again.", info),
  },
  warn: (info, message) => logger.warn(info, message),
  hold: (previous, next) => suddenDrop(previous.payload, next.payload),
  onNew: (previous, next) => {
    if (previous && previous.announced !== next.announced) notifyAvailabilityChanged(logger);
    void noteFirstListing(next.payload).catch((err) => logger.warn({ err }, "The first listing could not be recorded"));
  },
});
const unconfirmedUnits = () => keeper.kept()?.data.unconfirmed;
const age = () => { const kept = keeper.kept(); return kept ? Date.now() - kept.fetchedAt : Infinity; };
const visible = () => forSite(keeper.kept()!.data.payload, unconfirmedUnits());
const configured = () => Boolean(process.env.APPFOLIO_CLIENT_ID && process.env.APPFOLIO_CLIENT_SECRET);
const logFailure = (err: unknown) => logger.warn({ category: failureCategory(err) }, "Availability refresh failed");
/** Starts a refresh without waiting for it. */
const startRefresh = () => { keeper.refresh().catch((err) => { if (!(err instanceof RefreshNotDue)) logFailure(err); }); };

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
  if (keeper.kept()) {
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
  keeper.seed({ payload: seed, unconfirmed: new Set(), known: null, mediaReadAt: new Map(seed.units.map((unit) => [unit.unit, updatedAt])), justGone: new Set(), announced: fingerprint(seed) }, updatedAt);
  return true;
}

/** What a restart forgets. The database keeps the list. */
export function resetAvailabilityCacheForTests(): void {
  keeper.resetForTests();
  firstListingSeen = false;
  seedHealth = {
    status: "unevaluated",
    seedUpdatedAt: null,
    seedAgeHours: null,
    maxAgeHours: SEED_MAX_AGE_MS / (60 * 60 * 1000),
  };
}

/** At start: take the list shipped with the build. Nothing is read until a visit. */
export function prepareAvailability(log: { info: (o: object, msg: string) => void } = { info: () => {} }): void {
  if (getAvailabilityFixture() || !configured()) return;
  if (seedCacheFromBakedSnapshot()) log.info({}, "Availability cache seeded from baked build-time snapshot");
}

/** The list other parts of the server may act on: never one older than four hours. */
export async function getAvailabilitySnapshot(): Promise<AvailabilityPayload | null> {
  const fixture = getAvailabilityFixture();
  if (fixture) return fixture;
  await keeper.sync();
  if (age() < BROWSING_GRACE_MS) {
    if (age() >= CACHE_TTL_MS && configured()) startRefresh();
    return visible();
  }
  if (!configured()) return null;
  await keeper.refreshWithin(60_000);
  return age() < BROWSING_GRACE_MS ? visible() : null;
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
  if (!configured()) return { state: "unavailable" };
  await keeper.sync(OPEN_REFRESH_MS);
  if (age() >= OPEN_REFRESH_MS && (await keeper.refreshWithin(OPEN_WAIT_MS, OPEN_REFRESH_MS)) === "failed") logger.info({}, "The list was not read again for this apartment");
  if (age() >= BROWSING_GRACE_MS) return { state: "unavailable" };
  const list = visible();
  const unit = list.units.find((entry) => entry.unit === name);
  if (unit) return { state: "listed", unit, updatedAt: list.updatedAt };
  // Its title is not known yet, so it can be neither shown nor called unlisted.
  if (liveRun() && unconfirmedUnits()?.has(name)) return { state: "unavailable" };
  const { known, payload, justGone } = keeper.kept()!.data;
  // One read misses it. The next one decides whether its address redirects.
  if (justGone.has(name)) return { state: "unavailable" };
  const names = known && Date.now() - known.readAt < BROWSING_GRACE_MS ? known.units : null;
  if (payload.units.some((entry) => entry.unit === name) || names?.has(name)) return { state: "not-listed", anyOpen: list.units.length > 0 };
  return names ? { state: "unknown" } : { state: "unavailable" };
}

async function sendSnapshot(res: Response, snapshot: AvailabilityPayload, freshness: "fresh" | "grace"): Promise<void> {
  const payload = forSite(snapshot, unconfirmedUnits());
  // Every listing is still waiting for its title: that is not the same as nothing to rent.
  if (payload.units.length === 0 && snapshot.units.some((unit) => unconfirmedUnits()?.has(unit.unit))) {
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

router.get("/availability", async (_req, res) => {
  const fixture = getAvailabilityFixture();
  if (fixture) {
    res.json(fixture);
    return;
  }
  if (!configured()) {
    sendUnavailable(res, { error: "Availability feed is not configured" });
    return;
  }

  await keeper.sync();
  if (age() < BROWSING_GRACE_MS) {
    // A list still allowed is answered at once; a stale one is refreshed for the next view.
    const freshness = age() < CACHE_TTL_MS ? "fresh" : "grace";
    if (freshness === "grace") startRefresh();
    await sendSnapshot(res, keeper.kept()!.data.payload, freshness);
    return;
  }

  const outcome = await keeper.refreshWithin(COLD_REQUEST_CAP_MS);
  if (age() < BROWSING_GRACE_MS) {
    await sendSnapshot(res, keeper.kept()!.data.payload, "fresh");
  } else if (outcome === "late") {
    res.set("Retry-After", "5");
    sendUnavailable(res, { error: "Availability feed is warming up", pending: true });
  } else {
    sendUnavailable(res, { error: "Availability feed is temporarily unavailable" });
  }
});

/**
 * The visitor's browser asks this once for each page it opens. The request stays
 * open while a due refresh runs, so the refresh has the server's full power.
 */
router.post("/availability/refresh", async (_req, res) => {
  void remindAboutRechecks();
  if (!getAvailabilityFixture() && configured()) {
    await keeper.sync();
    if (age() >= CACHE_TTL_MS) await keeper.refreshWithin(HOLD_MS);
  }
  res.set("Cache-Control", "no-store").status(204).end();
});

export default router;
