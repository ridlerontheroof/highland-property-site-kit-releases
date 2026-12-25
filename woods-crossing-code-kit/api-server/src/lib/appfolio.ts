/**
 * AppFolio Reports API client for live unit availability.
 *
 * Calls the Unit Vacancy report (POST /api/v2/reports/unit_vacancy.json) on
 * the management company's AppFolio database using HTTP Basic auth, filters
 * the rows down to the property, and normalizes them into a small stable shape
 * the web app can render.
 *
 * The report's column names are controlled by AppFolio and can drift, so the
 * normalizer matches keys tolerantly (case/format-insensitive substring
 * matching) instead of hard-coding exact column names.
 *
 * Property-specific values are required through environment configuration.
 */

import { assertAppfolioWritesAllowed, listingsBase } from "./runMode";
import { recordFeeCopyCheck, reportStrippedFeeCopy } from "./feeCopyAlert";
import { DEFAULT_LEAD_SOURCE } from "./leadSource";
import { isTourUnitName } from "./tourUnit";
import { availabilityStage, AVAILABILITY_BUDGET as BUDGET } from "./availabilityBudget";
import { reportRows, type ReportRow as Row } from "./appfolioReports";
import { logger } from "./logger";

// PROPERTY CONFIG: set APPFOLIO_DATABASE to the management company's
// AppFolio database name (visible in your AppFolio portal URL:
// <database>.appfolio.com). Maps to property-config appfolio.database.
const _APPFOLIO_DATABASE = process.env.APPFOLIO_DATABASE?.trim();
if (!_APPFOLIO_DATABASE) {
  throw new Error(
    "APPFOLIO_DATABASE env var is required but not set. " +
    "Set it to your management company's AppFolio database name " +
    "(the subdomain prefix in your AppFolio portal URL, e.g. \"propertymanagement\"). " +
    "Maps to appfolio.database in property-config.json.",
  );
}
const APPFOLIO_DB = _APPFOLIO_DATABASE;
const APPFOLIO_BASE = `https://${APPFOLIO_DB}.appfolio.com/api/v2/reports`;

// Exact property name used for AppFolio's filters[property_list] and for
// row-level filtering in isPropertyRow(). Maps to property-config
// appfolio.propertyName. Set via APPFOLIO_PROPERTY_NAME env var.
const _APPFOLIO_PROPERTY_NAME = process.env.APPFOLIO_PROPERTY_NAME?.trim();
if (!_APPFOLIO_PROPERTY_NAME) {
  throw new Error(
    "APPFOLIO_PROPERTY_NAME env var is required but not set. " +
    "Set it to the exact property name shown in AppFolio (appfolio.propertyName from property-config.json).",
  );
}
/** Exact property name for the AppFolio listings filter (e.g. "Example Property"). */
const APPFOLIO_PROPERTY_NAME = _APPFOLIO_PROPERTY_NAME;
/** Capital letters and extra spaces do not matter when names are compared. */
const nameKey = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
const PROPERTY_MATCH = nameKey(APPFOLIO_PROPERTY_NAME);

export interface AvailableUnit {
  /** Apartment number as AppFolio writes it. */
  unit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  sqft: number | null;
  /** Advertised monthly rent in dollars. */
  rent: number | null;
  /** ISO date the unit becomes available, or null when unknown/now. */
  availableOn: string | null;
  /** Cover photo from the public AppFolio listing, when the unit is posted. */
  photoUrl: string | null;
  /** Public AppFolio listing detail page (full photo gallery), when posted. */
  listingUrl: string | null;
  /** YouTube video URL from the unit's marketing info, when set. */
  videoUrl: string | null;
  /** Full listing photo gallery (ordered), from the public listing page. */
  photos: string[];
  /** Listing info sections (Rental Terms, Pet Policy, Amenities, …). */
  details: DetailSection[];
  /** Listing headline from the public detail page, when posted. */
  marketingTitle: string | null;
  /** Listing description from the public detail page, when posted. */
  description: string | null;
}

export interface DetailSection {
  title: string;
  items: string[];
}

export interface AvailabilityPayload {
  units: AvailableUnit[];
  updatedAt: string;
}

/** Lower-case a key and strip everything that isn't a letter, for tolerant matching. */
function canon(key: string): string {
  return key.toLowerCase().replace(/[^a-z]/g, "");
}

/**
 * Find the first value in the row whose canonical key contains any needle.
 * Needles prefixed with "=" must match the canonical key exactly (for short
 * abbreviations like "bd"/"ba" that would otherwise over-match).
 */
function pick(row: Row, needles: string[], exclude: string[] = []): unknown {
  for (const [key, value] of Object.entries(row)) {
    const c = canon(key);
    if (exclude.some((e) => c.includes(e))) continue;
    if (needles.some((n) => (n.startsWith("=") ? c === n.slice(1) : c.includes(n)))) return value;
  }
  return undefined;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[$,\s]/g, "");
    if (cleaned === "") return null;
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

/** AppFolio sends 0 for a rent or a size that nobody filled in. */
const toPositive = (value: unknown): number | null => {
  const n = toNumber(value);
  return n !== null && n > 0 ? n : null;
};

function toDateString(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * True when the row belongs to this property. The whole name must match: one
 * property's name can be part of another's ("Oak Apts" and "Big Oak Apts"), and
 * a site must never list the other property's homes.
 */
export function isPropertyRow(row: Row): boolean {
  const name = pick(row, ["=propertyname"]);
  if (typeof name === "string") return nameKey(name) === PROPERTY_MATCH;
  // This column holds the name and the address: "Oak Apts - 1 Oak St Springfield".
  const prop = pick(row, ["property"], ["group", "id"]);
  if (typeof prop === "string") return nameKey(prop) === PROPERTY_MATCH || nameKey(prop).startsWith(`${PROPERTY_MATCH} - `);
  // When the report is already filtered upstream some views omit the property
  // column entirely; in that case keep the row.
  return prop === undefined;
}

/** Normalize one Unit Vacancy report row into an AvailableUnit. */
export function normalizeRow(row: Row): AvailableUnit | null {
  const unit = unitName(row);
  if (!unit) return null;

  // Units already re-rented (status "Vacant-Rented"/"Notice-Rented") are not
  // available — a new lease is signed, so never advertise them.
  const status = pick(row, ["unitstatus"]);
  if (typeof status === "string") {
    const s = status.toLowerCase();
    if (s.includes("rented") && !s.includes("unrented")) return null;
  }

  // Beds/baths arrive combined as "2/2.00" in the unit_vacancy detail view.
  let bedrooms: number | null = null;
  let bathrooms: number | null = null;
  const bedAndBath = pick(row, ["bedandbath"]);
  if (typeof bedAndBath === "string" && bedAndBath.includes("/")) {
    const [b, ba] = bedAndBath.split("/");
    bedrooms = toNumber(b);
    bathrooms = toNumber(ba);
  }
  bedrooms ??= toNumber(pick(row, ["bed", "=bd"], ["bedandbath"]));
  bathrooms ??= toNumber(pick(row, ["bath", "=ba"], ["bedandbath"]));

  const availableOn =
    toDateString(pick(row, ["availableon", "availabledate"], ["days"])) ??
    toDateString(pick(row, ["unitturntargetdate"])) ??
    toDateString(pick(row, ["lastmoveout", "moveout"], ["days", "lastmovein"]));

  return {
    unit,
    bedrooms,
    bathrooms,
    sqft: toPositive(pick(row, ["sqft", "squarefeet", "squarefootage"])),
    rent: toPositive(pick(row, ["advertisedrent", "marketrent", "rent"], ["deposit", "historical", "monthlease", "noleaseterm"])),
    availableOn,
    photoUrl: null,
    listingUrl: null,
    videoUrl: null,
    photos: [],
    details: [],
    marketingTitle: null,
    description: null,
  };
}

export interface ListingMedia {
  /** Apartment number, only when the address on the card spells it "Apt. 101". */
  unit: string | null;
  photoUrl: string | null;
  listingUrl: string;
}

const listingUrlFor = (uid: string) => `https://${APPFOLIO_DB}.appfolio.com/listings/detail/${uid}`;

/**
 * Parse the public AppFolio listings page into a map of listing UID → cover
 * photo + listing detail URL. The UID is the same as the unit's "rentable_uid"
 * in the Unit Directory. The address on a card is written in many ways
 * ("- 8J", "1W", "Unit H-1", "#03"), so it cannot identify the apartment.
 */
export function parseListingsHtml(html: string): Map<string, ListingMedia> {
  const media = new Map<string, ListingMedia>();
  const linkRe = /href="\/listings\/detail\/([a-f0-9-]+)"/gi;
  const firstSeen = new Map<string, number>();
  let lm: RegExpExecArray | null;
  while ((lm = linkRe.exec(html)) !== null) {
    const uid = lm[1].toLowerCase();
    if (!firstSeen.has(uid)) firstSeen.set(uid, lm.index);
  }
  const cards = [...firstSeen].sort((a, b) => a[1] - b[1]);
  cards.forEach(([uid, start], i) => {
    const segment = html.slice(start, cards[i + 1]?.[1] ?? html.length);
    media.set(uid, {
      unit: segment.match(/\bApt\.?\s*([A-Za-z0-9][A-Za-z0-9-]*)/)?.[1] ?? null,
      photoUrl: segment.match(/data-original="(https:\/\/images\.cdn\.appfolio\.com\/[^"]+)"/)?.[1] ?? null,
      listingUrl: listingUrlFor(uid),
    });
  });
  return media;
}

/**
 * Extract the ordered, deduplicated gallery photo URLs from a public listing
 * detail page.
 */

/**
 * Photo IDs to drop from unit galleries. AppFolio appends management-company
 * logo photos to every listing. Add any such IDs here.
 * PROPERTY CONFIG: replace or clear this set with IDs specific to the
 * management company's AppFolio logo/watermark photos.
 */
const EXCLUDED_PHOTO_IDS = new Set<string>();

export function parseDetailPhotos(html: string): string[] {
  const galleryRe =
    /https:\/\/images\.cdn\.appfolio\.com\/([^"'\s>]*)\/images\/([a-f0-9-]+)\/(?:medium|large)\.(jpe?g|png|webp)/gi;
  const seenIds = new Set<string>();
  const photos: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = galleryRe.exec(html)) !== null) {
    const [, db, id, type] = m;
    if (!seenIds.has(id) && !EXCLUDED_PHOTO_IDS.has(id.toLowerCase())) {
      seenIds.add(id);
      photos.push(`https://images.cdn.appfolio.com/${db}/images/${id}/large.${type}`);
    }
  }
  const marketingRe =
    /https:\/\/images\.cdn\.appfolio\.com\/[^"'\s>]*leads_marketing_photos\/([a-f0-9-]+)\/original\.(?:jpe?g|png|webp)/gi;
  const seen = new Set<string>();
  let mm: RegExpExecArray | null;
  while ((mm = marketingRe.exec(html)) !== null) {
    const url = mm[0];
    const id = mm[1].toLowerCase();
    if (!seen.has(url) && !EXCLUDED_PHOTO_IDS.has(id)) {
      seen.add(url);
      photos.push(url);
    }
  }
  return photos;
}

/**
 * Extract the unit's YouTube tour video from a public listing detail page.
 */
export function parseDetailVideo(html: string): string | null {
  const m = html.match(
    /https:\/\/(?:www\.)?youtube\.com\/watch\?v=([A-Za-z0-9_-]{6,20})/,
  );
  return m ? `https://www.youtube.com/watch?v=${m[1]}` : null;
}

/** Decode the handful of HTML entities AppFolio uses in list items. */
function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

/**
 * Known misspellings in the AppFolio amenity/appliance feed → corrected label.
 * PROPERTY CONFIG: add only typos observed in the property's AppFolio feed.
 */
const AMENITY_SPELLING_FIXES: [RegExp, string][] = [
  [/\bDiswasher\b/gi, "Dishwasher"],
];

export function fixAmenitySpelling(item: string): string {
  let out = item;
  for (const [re, fix] of AMENITY_SPELLING_FIXES) out = out.replace(re, fix);
  return out;
}

/**
 * Sentences in AppFolio marketing descriptions that contradict the
 * leasing-confirmed fee policy.
 * PROPERTY CONFIG: update this regex to match contradictory copy in the
 * AppFolio listings, or set it to never match if your feed is clean.
 */
const CONTRADICTORY_FEE_SENTENCE_RE =
  /(pet\s+deposit|pet\s+rent|deposit[^.!?\n]*per\s+pet|per\s+pet[^.!?\n]*deposit|admin\w*\s+fee[^.!?\n]*per\s+person)/i;

export function stripContradictoryFeeSentences(text: string, removed?: string[]): string {
  const cleaned = text
    .split(/(\n+)/)
    .map((part) => {
      if (/^\n+$/.test(part)) return part;
      const sentences = part.match(/[^.!?]*[.!?]+[)"']?\s*|[^.!?]+$/g) ?? [part];
      return sentences
        .filter((s) => {
          const keep =
            !CONTRADICTORY_FEE_SENTENCE_RE.test(s) ||
            /\bno\b[^.!?\n]*(pet\s+deposit|pet\s+rent)/i.test(s);
          if (!keep) removed?.push(s.trim());
          return keep;
        })
        .join("");
    })
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned;
}

/**
 * Property-wide amenities that must not appear in a unit's headline.
 * PROPERTY CONFIG: update to match verified building-level amenities.
 */
const PROPERTY_AMENITY_RE = /^(sauna|pool|hot\s*tub)$/i;

export function sanitizeMarketingTitle(title: string | null): string | null {
  if (!title) return null;
  title = title.replace(/call\s+today\s+and\s+schedule\s+your\s+tour/gi, "Schedule Your Tour Today");
  const withIdx = title.search(/\bwith\b/i);
  if (withIdx === -1) return title;
  const afterWith = title.slice(withIdx + 4);
  const inIdx = afterWith.toLowerCase().lastIndexOf(" in ");
  const listPart = inIdx === -1 ? afterWith : afterWith.slice(0, inIdx);
  const tail = inIdx === -1 ? "" : afterWith.slice(inIdx);
  const items = listPart
    .split(/,|&/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const kept = items.filter((item) => !PROPERTY_AMENITY_RE.test(item));
  if (kept.length === items.length) return title;
  const head = title.slice(0, withIdx).trimEnd();
  if (kept.length === 0) return `${head}${tail}`.replace(/\s{2,}/g, " ").trim();
  const list =
    kept.length === 1 ? kept[0] : `${kept.slice(0, -1).join(", ")} & ${kept[kept.length - 1]}`;
  return `${head} with ${list}${tail}`.replace(/\s{2,}/g, " ").trim();
}

export function parseDetailSections(html: string, removed?: string[]): DetailSection[] {
  const sections: DetailSection[] = [];
  const sectionRe = /<h3[^>]*>([^<]+)<\/h3>\s*<ul[^>]*>([\s\S]*?)<\/ul>/g;
  let m: RegExpExecArray | null;
  while ((m = sectionRe.exec(html)) !== null) {
    const title = decodeEntities(m[1].trim());
    const items = [...m[2].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
      .map((li) => fixAmenitySpelling(decodeEntities(li[1].replace(/<[^>]*>/g, "").trim())))
      .filter((item) => item.length > 0)
      .filter((item) => {
        const keep =
          !CONTRADICTORY_FEE_SENTENCE_RE.test(item) ||
          /\bno\b[^.!?\n]*(pet\s+deposit|pet\s+rent)/i.test(item);
        if (!keep) removed?.push(item);
        return keep;
      });
    if (title && items.length > 0) sections.push({ title, items });
  }
  return sections;
}

export function parseDetailTitle(html: string): string | null {
  const m = html.match(/<h2[^>]*class="[^"]*listing-detail__title[^"]*"[^>]*>([\s\S]*?)<\/h2>/);
  if (!m) return null;
  const title = decodeEntities(m[1].replace(/<[^>]*>/g, "").trim());
  return title || null;
}

export function parseDetailDescription(html: string, removed?: string[]): string | null {
  const m = html.match(/<p[^>]*class="[^"]*listing-detail__description[^"]*"[^>]*>([\s\S]*?)<\/p>/);
  if (!m) return null;
  const text = stripContradictoryFeeSentences(
    decodeEntities(m[1].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "").trim())
      .replace(/call\s+today\s+and\s+schedule\s+your\s+tour/gi, "Schedule Your Tour Today"),
    removed,
  );
  return text || null;
}

interface DetailInfo {
  photos: string[];
  details: DetailSection[];
  marketingTitle: string | null;
  description: string | null;
  videoUrl: string | null;
  strippedFeeCopy: string[];
}

/** AppFolio answers with a redirect or "not found" when a home has no live public listing. */
class NotListedError extends Error {}

async function fetchPage(url: string, label: string, signal: AbortSignal, redirect: RequestRedirect = "follow"): Promise<string> {
  const res = await fetch(url, { headers: { Accept: "text/html" }, signal, redirect });
  if (!res.ok) {
    void res.body?.cancel().catch(() => {});
    if ((res.status >= 300 && res.status < 400) || res.status === 404 || res.status === 410) throw new NotListedError(`AppFolio ${label} is not live: status ${res.status}`);
    throw new Error(`AppFolio ${label} failed: status ${res.status}`);
  }
  const html = await res.text();
  signal.throwIfAborted();
  return html;
}

async function fetchDetailInfo(listingUrl: string, signal: AbortSignal): Promise<DetailInfo> {
  const html = await fetchPage(listingUrl, "listing detail page", signal, "manual");
  const strippedFeeCopy: string[] = [];
  return {
    photos: parseDetailPhotos(html),
    details: parseDetailSections(html, strippedFeeCopy),
    marketingTitle: sanitizeMarketingTitle(parseDetailTitle(html)),
    description: parseDetailDescription(html, strippedFeeCopy),
    videoUrl: parseDetailVideo(html),
    strippedFeeCopy,
  };
}

/**
 * Fetch listing media from the public listings page.
 * PROPERTY CONFIG: update the "filters[property_list]" value to match the
 * property's name as it appears in AppFolio's public listings filter.
 */
async function fetchListingMedia(signal: AbortSignal): Promise<Map<string, ListingMedia>> {
  // Uses APPFOLIO_PROPERTY_NAME (property-config appfolio.propertyName) for the listings filter.
  const url = `https://${APPFOLIO_DB}.appfolio.com/listings?${encodeURIComponent("filters[property_list]")}=${encodeURIComponent(APPFOLIO_PROPERTY_NAME)}`;
  return parseListingsHtml(await fetchPage(url, "public listings page", signal));
}

/**
 * Extract the listable UID from a public AppFolio listing URL.
 */
export function listableUidFromListingUrl(listingUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(listingUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (!host.endsWith(".appfolio.com")) return null;
  const m = url.pathname.match(/^\/listings\/detail\/([A-Fa-f0-9-]+)\/?$/i);
  return m ? m[1].toLowerCase() : null;
}

export function applyUrlForListing(listingUrl: string): string | null {
  const uid = listableUidFromListingUrl(listingUrl);
  if (!uid) return null;
  const origin = new URL(listingUrl).origin;
  return `${origin}/listings/rental_applications/new?listable_uid=${uid}&source=${encodeURIComponent(DEFAULT_LEAD_SOURCE)}`;
}

export interface GuestCardInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  listableUid: string;
  source?: string;
}

/**
 * Normalize a guest-card name: AppFolio rejects a first_name containing a
 * space with a 422, so split extra words into last_name.
 */
export function normalizeGuestCardName(
  firstName: string,
  lastName: string,
): { firstName: string; lastName: string } {
  const parts = firstName.trim().split(/\s+/);
  if (parts.length <= 1) return { firstName: firstName.trim(), lastName: lastName.trim() };
  const extra = parts.slice(1).join(" ");
  return {
    firstName: parts[0],
    lastName: `${extra} ${lastName}`.trim(),
  };
}

/** Returns the guest card number when AppFolio tells it. */
export async function createGuestCard(input: GuestCardInput): Promise<string | null> {
  assertAppfolioWritesAllowed();
  const name = normalizeGuestCardName(input.firstName, input.lastName);
  const source = input.source ?? DEFAULT_LEAD_SOURCE;
  const res = await fetch(`${listingsBase(APPFOLIO_DB)}/api/guest_cards`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
    body: JSON.stringify({
      first_name: name.firstName,
      last_name: name.lastName,
      email_address: input.email,
      phone_number: input.phone,
      listable_uid: input.listableUid,
      source,
      skip_cta_for_new_inquiries: true,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `AppFolio guest card failed: status ${res.status} body=${detail ? JSON.stringify(detail.slice(0, 300)) : "<empty>"}`,
    );
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const id = data.guest_card_id ?? data.guestCardId;
  return typeof id === "string" || typeof id === "number" ? String(id) : null;
}

/** The unit name in a report row, or an empty string. */
function unitName(row: Row): string {
  const raw = pick(row, ["unitname", "unitnumber", "unit"], ["type", "status", "id", "visibility", "tags", "turn"]);
  return typeof raw === "string" ? raw.trim() : typeof raw === "number" ? String(raw) : "";
}

function basicAuth(clientId: string, clientSecret: string): string {
  return `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
}

/**
 * The UID of the property's dedicated tour unit when this Unit Directory row
 * is that unit, otherwise null. The unit column must match a configured name
 * exactly, so an address or a longer unit name that contains "tour" never
 * matches.
 */
export function matchDedicatedTourUnitRow(row: Row): string | null {
  if (!isPropertyRow(row)) return null;
  const name = pick(row, ["=unitname", "=unit"]);
  if (typeof name !== "string" || !isTourUnitName(name)) return null;
  const uid = pick(row, ["=rentableuid"]);
  return typeof uid === "string" && uid.trim() ? uid.trim().toLowerCase() : null;
}

const TOUR_UID_TTL_MS = 6 * 60 * 60 * 1000;
let tourUidCache: { uid: string; fetchedAt: number } | null = null;
let tourUidInflight: Promise<string | null> | null = null;

export function resetTourUnitUidCacheForTests(): void {
  tourUidCache = null;
  tourUidInflight = null;
}

async function lookUpTourUnitUid(clientId: string, clientSecret: string): Promise<string | null> {
  const rows = await availabilityStage("directory", BUDGET.posting, undefined, (signal) =>
    reportRows(`${APPFOLIO_BASE}/unit_directory.json`, basicAuth(clientId, clientSecret), "{}", signal));
  const uids = new Set(rows.map(matchDedicatedTourUnitRow).filter((uid): uid is string => uid !== null));
  if (uids.size !== 1) {
    // Not cached: the leasing team may be renaming the unit right now.
    tourUidCache = null;
    logger.error(
      { matches: uids.size },
      uids.size === 0
        ? "No tour unit found in AppFolio; general tour requests go to the leasing inbox"
        : "More than one AppFolio unit matches the tour unit name; general tour requests go to the leasing inbox",
    );
    return null;
  }
  const [uid] = uids;
  tourUidCache = { uid, fetchedAt: Date.now() };
  return uid;
}

/**
 * Resolve the dedicated tour unit (see lib/tourUnit.ts) to the UID that
 * AppFolio's showing scheduler books against. The unit is not posted to the
 * website, so its UID comes from the Unit Directory report.
 *
 * Null means "book by lead form instead": the unit is missing, or more than
 * one unit matches and the site must not guess. When the report itself cannot
 * be read, the last known UID keeps working.
 */
export async function resolveTourUnitListableUid(): Promise<string | null> {
  if (tourUidCache && Date.now() - tourUidCache.fetchedAt < TOUR_UID_TTL_MS) return tourUidCache.uid;
  const clientId = process.env.APPFOLIO_CLIENT_ID;
  const clientSecret = process.env.APPFOLIO_CLIENT_SECRET;
  if (!clientId || !clientSecret) return tourUidCache?.uid ?? null;
  tourUidInflight ??= lookUpTourUnitUid(clientId, clientSecret).finally(() => { tourUidInflight = null; });
  try {
    return await tourUidInflight;
  } catch {
    return tourUidCache?.uid ?? null;
  }
}

interface UnitMarketing {
  /** Every apartment number of the property, listed or not. */
  all: Set<string>;
  /** Units flagged "Posted to Website" in AppFolio. */
  posted: Set<string>;
  /** Unit → YouTube video URL, when set. */
  videos: Map<string, string>;
  /** Unit → UID of its public listing page. */
  uids: Map<string, string>;
  /** False when no unit in the directory belongs to the configured property. */
  propertyFound: boolean;
}

const isYes = (value: unknown) => value === true || (typeof value === "string" && value.trim().toLowerCase() === "yes");
const LISTING_UID_RE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

async function fetchUnitMarketing(auth: string, signal: AbortSignal): Promise<UnitMarketing> {
  const marketing: UnitMarketing = { all: new Set(), posted: new Set(), videos: new Map(), uids: new Map(), propertyFound: false };
  for (const row of await reportRows(`${APPFOLIO_BASE}/unit_directory.json`, auth, "{}", signal)) {
    if (!isPropertyRow(row)) continue;
    marketing.propertyFound = true;
    const unit = unitName(row);
    if (!unit) continue;
    marketing.all.add(unit);
    if (isYes(pick(row, ["postedtowebsite"]))) marketing.posted.add(unit);
    const uid = pick(row, ["=rentableuid"]);
    if (typeof uid === "string" && LISTING_UID_RE.test(uid.trim().toLowerCase())) marketing.uids.set(unit, uid.trim().toLowerCase());
    const video = pick(row, ["youtube"]);
    if (typeof video === "string" && video.trim().startsWith("https://")) marketing.videos.set(unit, video.trim());
  }
  return marketing;
}

/** Units whose public listing page could not be read in this refresh, so their photos and text are unknown, not gone. */
const unreadMedia = new WeakMap<AvailabilityPayload, Set<string>>();
export const unitsWithUnreadMedia = (payload: AvailabilityPayload): ReadonlySet<string> =>
  unreadMedia.get(payload) ?? new Set();

/** Apartment numbers that exist, or nothing when the Unit Directory could not be read. */
const knownUnits = new WeakMap<AvailabilityPayload, ReadonlySet<string>>();
export const unitsKnownWith = (payload: AvailabilityPayload): ReadonlySet<string> | undefined => knownUnits.get(payload);

/** `readFirst` names apartments whose listing page has not been read yet, so a long list cannot starve them. */
export async function fetchAvailability(clientId: string, clientSecret: string, readFirst: ReadonlySet<string> = new Set()): Promise<AvailabilityPayload> {
  return availabilityStage("overall", BUDGET.overall, undefined, (signal) =>
    fetchWithinBudget(basicAuth(clientId, clientSecret), signal, readFirst));
}

async function fetchWithinBudget(auth: string, signal: AbortSignal, readFirst: ReadonlySet<string>): Promise<AvailabilityPayload> {
  const rows = await availabilityStage("vacancy", BUDGET.vacancy, signal, (child) =>
    reportRows(`${APPFOLIO_BASE}/unit_vacancy.json`, auth,
      JSON.stringify({ level_of_detail: "detail_view", unit_visibility: "active" }), child));

  const propertyRows = rows.filter(isPropertyRow);
  const vacant = propertyRows
    .map(normalizeRow)
    .filter((u): u is AvailableUnit => u !== null && !isTourUnitName(u.unit))
    .sort((a, b) => a.unit.localeCompare(b.unit, "en", { numeric: true }));
  // The Unit Vacancy report also says which homes are posted.
  const postedInVacancy = new Set(propertyRows.filter((row) => isYes(pick(row, ["postedtowebsite"]))).map(unitName));

  const [listings, directory] = await Promise.allSettled([
    availabilityStage("listings", BUDGET.posting, signal, fetchListingMedia),
    availabilityStage("directory", BUDGET.posting, signal, (child) => fetchUnitMarketing(auth, child)),
  ]);
  signal.throwIfAborted();
  const cards = listings.status === "fulfilled" ? listings.value : new Map<string, ListingMedia>();
  const marketing = directory.status === "fulfilled" ? directory.value : null;

  // A misspelled property name must not tell visitors that nothing is available.
  if (marketing && !marketing.propertyFound) {
    throw new Error("Invalid AppFolio property name: no unit in the Unit Directory belongs to it");
  }

  /** The home's card on the public listings page. Its UID decides; the address only when the directory is down. */
  const cardFor = (unit: string): ListingMedia | undefined => {
    const uid = marketing?.uids.get(unit);
    if (uid) return cards.get(uid);
    const sameName = [...cards.values()].filter((card) => card.unit === unit);
    return sameName.length === 1 ? sameName[0] : undefined;
  };

  // Advertise only homes the leasing team posted to the website: a report says
  // so or the home is on the public listings page. When the reports do not
  // tell us and the listings page has homes we cannot name, fail so the last
  // good list keeps serving.
  if (!marketing && postedInVacancy.size === 0 && (cards.size === 0 || [...cards.values()].some((card) => !card.unit))) {
    throw new Error("AppFolio posted-to-website sources unavailable; keeping last snapshot");
  }
  const units = vacant.filter((u) => cardFor(u.unit) || marketing?.posted.has(u.unit) || postedInVacancy.has(u.unit));

  const unread = new Set<string>();
  const listingPages = new Map<string, string>();
  for (const unit of units) {
    const card = cardFor(unit.unit);
    const uid = marketing?.uids.get(unit.unit);
    unit.photoUrl = card?.photoUrl ?? null;
    unit.listingUrl = card?.listingUrl ?? null;
    unit.videoUrl = marketing?.videos.get(unit.unit) ?? null;
    // Not on the listings page: its own page is used only once it is seen to be live.
    const page = card?.listingUrl ?? (uid ? listingUrlFor(uid) : null);
    if (page) listingPages.set(unit.unit, page);
    if (page || !marketing || listings.status === "rejected") unread.add(unit.unit);
  }

  // Photos and listing text are optional. One page at a time stays polite to
  // the listings host, and running out of time never invalidates the list.
  await availabilityStage("enrichment", BUDGET.enrichment, signal, async (optional) => {
    for (const unit of [...units].sort((a, b) => Number(readFirst.has(b.unit)) - Number(readFirst.has(a.unit)))) {
      if (optional.aborted) return;
      const listingUrl = listingPages.get(unit.unit);
      if (!listingUrl) continue;
      try {
        const info = await availabilityStage("detail", BUDGET.detail, optional, (child) => fetchDetailInfo(listingUrl, child));
        optional.throwIfAborted();
        unit.listingUrl = listingUrl;
        unit.photos = info.photos;
        unit.details = info.details;
        unit.marketingTitle = info.marketingTitle;
        unit.description = info.description;
        unit.videoUrl = info.videoUrl ?? unit.videoUrl;
        unread.delete(unit.unit);
        if (info.strippedFeeCopy.length > 0) void reportStrippedFeeCopy(unit.unit, info.strippedFeeCopy);
        recordFeeCopyCheck(info.strippedFeeCopy.length > 0 ? "stripped" : "clean");
      } catch (error) {
        if (error instanceof NotListedError) {
          // AppFolio said that there is no live listing, so no link and no old photos.
          unit.listingUrl = null;
          unit.photoUrl = null;
          unread.delete(unit.unit);
        } else recordFeeCopyCheck("failed");
      }
    }
  }).catch(() => {});
  signal.throwIfAborted();

  const payload = { units, updatedAt: new Date().toISOString() };
  unreadMedia.set(payload, unread);
  if (marketing) knownUnits.set(payload, new Set([...marketing.all, ...propertyRows.map(unitName).filter(Boolean)].filter((name) => !isTourUnitName(name))));
  return payload;
}
