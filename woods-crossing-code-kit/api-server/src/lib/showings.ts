/**
 * AppFolio showing-scheduler client.
 *
 * Replicates the behind-the-scenes requests of AppFolio's hosted
 * "Schedule a Showing" page (listings/showings/new) so the site can offer a
 * property-branded booking flow whose submissions land in AppFolio's showing
 * scheduler exactly as if the prospect used the hosted page:
 *
 *  1. POST /listings/api/guest_cards       — step-1 contact info (snake_case
 *     body — camelCase gets a bare 400); the response carries a guest_card_id.
 *  2. GET  /listings/api/listings/<uid>/availabilities — live time slots
 *     (anonymous; query params MUST be snake_case, camelCase gets a 422).
 *  3. POST /listings/api/showings          — books the appointment, authorized
 *     by guest_card_id alone (AppFolio stopped issuing X-JWT tokens 2026-07;
 *     a Bearer header is attached only if one ever reappears). AppFolio then
 *     fires its own confirmation/reminder messaging unchanged.
 *
 * Slot times historically arrived as property-local wall time
 * ("YYYY/MM/DD HH:mm"); since 2026-07 AppFolio sends ISO-8601 with offset
 * ("2026-07-30T10:30:00-05:00") and dash dates ("2026-07-30"). This module
 * accepts BOTH formats and normalizes them to the legacy canonical shape
 * (slash dates + property-local wall times) so every downstream consumer —
 * the routes' slot revalidation, the web client's grouping/labels, and the
 * booking POST (which has always sent ISO instants) — is format-agnostic.
 * Conversion uses the property's timezone (America/Chicago) so bookings are
 * exact regardless of where the server or visitor sits.
 *
 * If AppFolio's format drifts AGAIN, normalizeAvailabilities counts raw vs
 * accepted timeslots so callers can detect the "every slot silently dropped"
 * failure mode (see showingFormatAlert.ts) instead of showing an empty
 * calendar for weeks.
 *
 * This mirrors the proven guest-card pattern in appfolio.ts: unofficial
 * hosted-form replication, so every failure is explicit and loud — callers
 * own the fallback (lead capture + hosted-page handoff).
 */

// PROPERTY CONFIG: set APPFOLIO_DATABASE to the management company's
// AppFolio database name (e.g. "propertymanagement"). See appfolio.ts for details.
const _SHOWINGS_APPFOLIO_DATABASE = process.env.APPFOLIO_DATABASE?.trim();
if (!_SHOWINGS_APPFOLIO_DATABASE) {
  throw new Error(
    "APPFOLIO_DATABASE env var is required for showings but not set. " +
    "Set it to your management company's AppFolio database name " +
    "(the subdomain prefix in your AppFolio portal URL, e.g. \"propertymanagement\"). " +
    "Maps to appfolio.database in property-config.json.",
  );
}
const APPFOLIO_DB = _SHOWINGS_APPFOLIO_DATABASE;
const LISTINGS_BASE = listingsBase(APPFOLIO_DB);
const WRITE_TIMEOUT_MS = 15_000;

import { DEFAULT_LEAD_SOURCE } from "./leadSource";
import { normalizeGuestCardName } from "./appfolio";
import { assertAppfolioWritesAllowed, listingsBase } from "./runMode";

/** Attribution shown to the leasing team; keep in sync with the guest-card push. */
export const SHOWING_SOURCE = DEFAULT_LEAD_SOURCE;

/**
 * Timezone the property's slot wall times are quoted in.
 * Read from PROPERTY_TIMEZONE env var (nap.timezone from property-config.json).
 * Examples: "America/Chicago", "America/Denver", "America/New_York"
 * PROPERTY CONFIG: set PROPERTY_TIMEZONE for the property's timezone.
 * Missing = loud startup failure — a silent wrong-timezone default mis-schedules showings.
 */
const _PROPERTY_TIMEZONE = process.env.PROPERTY_TIMEZONE?.trim();
if (!_PROPERTY_TIMEZONE) {
  throw new Error(
    "PROPERTY_TIMEZONE env var is required but not set. " +
    "Set it to your property's IANA timezone string (nap.timezone from property-config.json). " +
    "Examples: \"America/Denver\", \"America/Chicago\", \"America/New_York\".",
  );
}
export const PROPERTY_TIMEZONE = _PROPERTY_TIMEZONE;

/** Hosted AppFolio scheduling page for a listing — the visitor-facing fallback. */
export function hostedShowingsUrl(listableUid: string, source: string = SHOWING_SOURCE): string {
  // The hosted fallback keeps the visit's campaign attribution when one was
  // captured; callers pass a pre-sanitized source or omit it for the default.
  return `${LISTINGS_BASE}/showings/new?listable_uid=${encodeURIComponent(listableUid)}&source=${encodeURIComponent(source)}`;
}

export interface ShowingSlot {
  /** Canonical property-local wall time, "YYYY/MM/DD HH:mm" (normalized from either AppFolio format). */
  time: string;
  /** AppFolio agent (assigned_user_id) offering this slot. */
  agentId: number;
}

export interface ShowingDay {
  /** "YYYY/MM/DD" property-local date. */
  date: string;
  slots: ShowingSlot[];
}

export interface ShowingAvailabilities {
  /** Appointment length in minutes (prospect_scheduled_showing_duration). */
  durationMinutes: number;
  days: ShowingDay[];
  futureAvailabilitiesExist: boolean;
  /** "YYYY/MM/DD" when AppFolio suggests jumping ahead, else null (normalized from either format). */
  firstAvailableDate: string | null;
  /** Raw timeslot entries AppFolio sent, before format validation. */
  rawTimeslotCount: number;
  /** Timeslots that parsed into a bookable canonical slot. */
  acceptedSlotCount: number;
  /**
   * Non-null when the jump-ahead guard caught AppFolio contradicting itself:
   * the first (find_first_available_date=true) window claimed no open days,
   * but slots genuinely existed on days before `first_available_date`. The
   * recovered days ARE included in `days` — this flag exists so the route can
   * alarm loudly (see showingFormatAlert.detectNearTermSkip) instead of the
   * skip staying invisible (observed 2026-07-29: page offered 8/1 while the
   * hosted AppFolio page had open times on 7/30 and 7/31).
   */
  nearTermRecovery: NearTermRecovery | null;
  /** Set when reading forward ended before the days were covered. */
  stoppedEarly?: "error" | "time" | "cap";
}

export interface NearTermRecovery {
  /**
   * "recheck": re-reading the original window WITHOUT the jump hint found
   * slots the hinted response omitted. "jump_overshoot": the jump window
   * (started a day early, hosted-page parity) found slots on days before
   * the first_available_date AppFolio pointed at.
   */
  mode: "recheck" | "jump_overshoot";
  /** The first_available_date AppFolio sent ("YYYY/MM/DD"). */
  firstAvailableDate: string;
  /** Days with open slots that the jump would have skipped ("YYYY/MM/DD"). */
  recoveredDates: string[];
}

/**
 * The "every slot silently dropped" failure mode: AppFolio sent timeslots but
 * none parsed — its format drifted again. Callers must treat this loudly
 * (error log, slots_degraded heartbeat, alert email), never as "no openings".
 */
export function allSlotsDropped(a: Pick<ShowingAvailabilities, "rawTimeslotCount" | "acceptedSlotCount">): boolean {
  return a.rawTimeslotCount > 0 && a.acceptedSlotCount === 0;
}

const SLOT_TIME_RE = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/;
/** ISO-8601 with explicit offset (or Z), as AppFolio sends since 2026-07. */
const ISO_SLOT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const DATE_RE = /^(\d{4})[/-](\d{2})[/-](\d{2})$/;

/** Normalize a "YYYY/MM/DD" or "YYYY-MM-DD" date to canonical "YYYY/MM/DD", else null. */
export function normalizeDateKey(date: unknown): string | null {
  if (typeof date !== "string") return null;
  const m = date.match(DATE_RE);
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null;
}

/**
 * Convert an ISO-with-offset slot time to the canonical property-local wall
 * time ("YYYY/MM/DD HH:mm"). The offset makes the instant exact; Intl maps it
 * into the property timezone, so a slot renders and books identically whether
 * AppFolio quoted it in CDT, CST, or UTC.
 */
export function isoSlotToWallTime(iso: string, timeZone = PROPERTY_TIMEZONE): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) {
    throw new Error(`Malformed ISO showing slot time: ${JSON.stringify(iso)}`);
  }
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = String(Number(get("hour")) % 24).padStart(2, "0");
  return `${get("year")}/${get("month")}/${get("day")} ${hour}:${get("minute")}`;
}

/** Parse a slot time in EITHER AppFolio format to canonical wall time, or null. */
function toCanonicalSlotTime(time: unknown): string | null {
  if (typeof time !== "string") return null;
  if (SLOT_TIME_RE.test(time)) return time;
  if (ISO_SLOT_RE.test(time)) {
    try {
      return isoSlotToWallTime(time);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Convert an AppFolio slot wall time ("YYYY/MM/DD HH:mm", property-local) to
 * a Date instant, honoring the property timezone's DST offset for that
 * moment. Throws on malformed input — a booking must never be made for a
 * guessed time.
 */
export function slotTimeToDate(slotTime: string, timeZone = PROPERTY_TIMEZONE): Date {
  const m = slotTime.match(SLOT_TIME_RE);
  if (!m) throw new Error(`Malformed showing slot time: ${JSON.stringify(slotTime)}`);
  const [, y, mo, d, h, mi] = m.map(Number) as unknown as number[];
  // First interpretation: treat the wall time as UTC, then correct by the
  // zone offset at that instant. One correction pass is exact except within
  // a DST transition hour; a second pass fixes that.
  let utc = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 2; i++) {
    const offsetMs = utc - wallTimeAsUtc(new Date(utc), timeZone);
    const corrected = Date.UTC(y, mo - 1, d, h, mi) + offsetMs;
    if (corrected === utc) break;
    utc = corrected;
  }
  return new Date(utc);
}

/** How a real booking answered (2026-12-25): property wall time, with no offset. Seconds are optional. */
const RETURNED_WALL_RE = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/;
/** ISO 8601 that says its own offset. */
const RETURNED_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(\.\d{1,9})?)?(?:Z|([+-])(\d{2}):?(\d{2}))$/;

/** The fields as if they were UTC, or null when there is no such date or time. */
function calendarTime(fields: (string | undefined)[]): number | null {
  const [y, mo, d, h, mi, s] = fields.map((field) => Number(field ?? 0));
  const utc = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  const read = [utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate(), utc.getUTCHours(), utc.getUTCMinutes(), utc.getUTCSeconds()];
  return [y, mo, d, h, mi, s].every((value, i) => value === read[i]) ? utc.getTime() : null;
}

/**
 * Every instant a start time returned by AppFolio can mean, in milliseconds.
 * A value without an offset is property time, never the server's time. Empty
 * when it cannot be read: any other format, an impossible date, or a time the
 * spring clock change skips. Two instants in the hour the fall change repeats.
 */
export function returnedStartTimes(value: unknown, timeZone = PROPERTY_TIMEZONE): number[] {
  if (typeof value !== "string") return [];
  const wall = RETURNED_WALL_RE.exec(value);
  if (wall) {
    const asUtc = calendarTime(wall.slice(1));
    if (asUtc === null) return [];
    // The offsets in force a day before and after cover both sides of a clock change.
    const offsets = [-86_400_000, 86_400_000].map((shift) => wallTimeAsUtc(new Date(asUtc + shift), timeZone) - (asUtc + shift));
    return [...new Set(offsets.map((offset) => asUtc - offset))].filter((instant) => wallTimeAsUtc(new Date(instant), timeZone) === asUtc);
  }
  const iso = RETURNED_ISO_RE.exec(value);
  if (!iso) return [];
  const [, y, mo, d, h, mi, s, fraction, sign, offsetHours, offsetMinutes] = iso;
  const asUtc = calendarTime([y, mo, d, h, mi, s]);
  if (asUtc === null || Number(offsetHours ?? 0) > 14 || Number(offsetMinutes ?? 0) > 59) return [];
  const offset = (sign === "-" ? -1 : 1) * (Number(offsetHours ?? 0) * 60 + Number(offsetMinutes ?? 0)) * 60_000;
  return [asUtc + Math.floor(Number(fraction ?? 0) * 1000) - offset];
}

/** The zone-local wall-clock fields of `date`, re-encoded as a UTC timestamp. */
function wallTimeAsUtc(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
}

/** Today's date in the property timezone, formatted MM/DD/YYYY for AppFolio. */
export function propertyTodayMMDDYYYY(now = new Date(), timeZone = PROPERTY_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("month")}/${get("day")}/${get("year")}`;
}

type Json = Record<string, unknown>;

/** Normalize the snake_case availabilities response into ShowingAvailabilities. */
export function normalizeAvailabilities(data: Json): ShowingAvailabilities {
  const rawDays = Array.isArray(data.availabilities_by_date) ? data.availabilities_by_date : [];
  const days: ShowingDay[] = [];
  let rawTimeslotCount = 0;
  let acceptedSlotCount = 0;
  for (const raw of rawDays as Json[]) {
    const date = normalizeDateKey(raw?.date);
    if (!date) continue;
    const slots: ShowingSlot[] = [];
    for (const s of (Array.isArray(raw.timeslots) ? raw.timeslots : []) as Json[]) {
      rawTimeslotCount += 1;
      const time = toCanonicalSlotTime(s?.time);
      if (time && typeof s?.agent_id === "number") {
        slots.push({ time, agentId: s.agent_id });
        acceptedSlotCount += 1;
      }
    }
    days.push({ date, slots });
  }
  const duration = typeof data.prospect_scheduled_showing_duration === "number"
    ? data.prospect_scheduled_showing_duration
    : null;
  if (duration === null || duration <= 0) {
    throw new Error("AppFolio availabilities response missing showing duration");
  }
  return {
    durationMinutes: duration,
    days,
    futureAvailabilitiesExist: data.future_availabilities_exist === true,
    firstAvailableDate: normalizeDateKey(data.first_available_date),
    rawTimeslotCount,
    acceptedSlotCount,
    nearTermRecovery: null,
  };
}

/** "YYYY/MM/DD" canonical date key → the previous calendar day, same format. */
function previousDayKey(dateKey: string): string {
  const [y, mo, d] = dateKey.split("/").map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d - 1));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCDate())}`;
}

/** "YYYY/MM/DD" date key → AppFolio's "MM/DD/YYYY" start_date param. */
function keyToMMDDYYYY(dateKey: string): string {
  const [y, mo, d] = dateKey.split("/");
  return `${mo}/${d}/${y}`;
}

/** "MM/DD/YYYY" start_date param → canonical "YYYY/MM/DD" date key. */
function mmddyyyyToKey(startDate: string): string {
  const [mo, d, y] = startDate.split("/");
  return `${y}/${mo}/${d}`;
}

/** Tour times are read this far ahead, counting today. */
export const TOUR_DAYS_AHEAD = 14;
/** Requests made after the first window, at most. */
export const MAX_FORWARD_REQUESTS = 6;
/** Everything for one visitor, first window included, ends within this. */
export const AVAILABILITY_TIME_LIMIT_MS = 15_000;
const AVAILABILITY_REQUEST_MS = 8_000;

/** "YYYY/MM/DD" date key → that many calendar days later. */
function addDaysKey(dateKey: string, count: number): string {
  const [y, mo, d] = dateKey.split("/").map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d + count));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCDate())}`;
}

/** One availabilities request, normalized — no jump-ahead logic. */
async function fetchAvailabilitiesOnce(
  listableUid: string,
  startDateMMDDYYYY: string,
  findFirstAvailableDate: boolean,
  deadline = Date.now() + AVAILABILITY_REQUEST_MS,
): Promise<ShowingAvailabilities> {
  const query = new URLSearchParams({
    start_date: startDateMMDDYYYY,
    find_first_available_date: String(findFirstAvailableDate),
  });
  const res = await fetch(
    `${LISTINGS_BASE}/api/listings/${encodeURIComponent(listableUid)}/availabilities?${query}`,
    { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(Math.max(1, Math.min(AVAILABILITY_REQUEST_MS, deadline - Date.now()))) },
  );
  if (!res.ok) {
    throw await appfolioResponseError("AppFolio availabilities failed", res);
  }
  return normalizeAvailabilities((await res.json()) as Json);
}

/**
 * Fetch live showing availabilities for a listing. `findFirstAvailableDate`
 * lets AppFolio suggest the first date with open slots; when it does and the
 * requested window is empty, we follow the suggestion once (same behavior as
 * the hosted page) — but never blindly.
 *
 * Why the guards (2026-07-29 incident): the production page offered 8/1 as
 * the soonest tour day while AppFolio's hosted page had open times on 7/30
 * and 7/31. The only pipeline stage that can skip genuinely open near-term
 * days is this jump-ahead trusting a wrong/stale `first_available_date` after
 * an empty first window. So before jumping we:
 *
 *  1. Re-read the SAME window without the find_first_available_date hint
 *     (the hint changes AppFolio's server codepath); if slots appear, serve
 *     them and flag `nearTermRecovery` so the route alarms.
 *  2. Jump starting one day BEFORE first_available_date (the hosted page
 *     effectively does this: it parses the date with `new Date("YYYY-MM-DD")`,
 *     which lands a day early in US timezones), so an off-by-one hint can't
 *     hide an open day.
 *  3. If the jump window reveals slots on days before first_available_date,
 *     flag that too (`jump_overshoot`).
 */
async function fetchFirstWindow(
  listableUid: string,
  startDateMMDDYYYY: string,
  findFirstAvailableDate: boolean,
  deadline: number,
): Promise<ShowingAvailabilities> {
  const first = await fetchAvailabilitiesOnce(listableUid, startDateMMDDYYYY, findFirstAvailableDate, deadline);
  const hasSlots = first.days.some((d) => d.slots.length > 0);
  if (hasSlots || !findFirstAvailableDate || !first.firstAvailableDate) return first;
  const fad = first.firstAvailableDate;

  // Guard 1: re-check the original window without the jump hint before
  // trusting it. Only runs on the (rare) fully-empty-window path.
  const recheck = await fetchAvailabilitiesOnce(listableUid, startDateMMDDYYYY, false, deadline);
  const recoveredDates = recheck.days.filter((d) => d.slots.length > 0).map((d) => d.date);
  if (recoveredDates.length > 0) {
    return {
      ...recheck,
      firstAvailableDate: fad,
      nearTermRecovery: { mode: "recheck", firstAvailableDate: fad, recoveredDates },
    };
  }

  // Guard 2: jump from one day before the suggested date (hosted-page
  // parity), never earlier than the window we already confirmed empty.
  const startKey = mmddyyyyToKey(startDateMMDDYYYY);
  const dayBefore = previousDayKey(fad);
  const jumpKey = dayBefore > startKey ? dayBefore : fad;
  const jumped = await fetchAvailabilitiesOnce(listableUid, keyToMMDDYYYY(jumpKey), false, deadline);
  const earlyDates = jumped.days
    .filter((d) => d.slots.length > 0 && d.date < fad)
    .map((d) => d.date);
  if (earlyDates.length > 0) {
    return {
      ...jumped,
      nearTermRecovery: { mode: "jump_overshoot", firstAvailableDate: fad, recoveredDates: earlyDates },
    };
  }
  return jumped;
}

/** One entry for each day, in date order, with each time once, in AppFolio's order. */
function mergeDays(days: ShowingDay[]): ShowingDay[] {
  const byDate = new Map<string, Map<string, ShowingSlot>>();
  for (const day of days) {
    const slots = byDate.get(day.date) ?? new Map<string, ShowingSlot>();
    byDate.set(day.date, slots);
    for (const slot of day.slots) if (!slots.has(`${slot.time}|${slot.agentId}`)) slots.set(`${slot.time}|${slot.agentId}`, slot);
  }
  return [...byDate].sort(([a], [b]) => a.localeCompare(b)).map(([date, slots]) => ({ date, slots: [...slots.values()] }));
}

const lastDate = (days: ShowingDay[]) => days.reduce((last, day) => (day.date > last ? day.date : last), "");

/**
 * AppFolio answers with a few days from `start_date` (four, when this was
 * written), lists empty days too and ignores an end date. So each further
 * request starts the day after the last day it listed, until `daysAhead` days
 * are covered or AppFolio says there is nothing later. A later request that
 * fails keeps the times already found.
 */
async function readForward(listableUid: string, first: ShowingAvailabilities, endKey: string, deadline: number): Promise<ShowingAvailabilities> {
  const days = [...first.days];
  let last = lastDate(first.days);
  let more = first.futureAvailabilitiesExist;
  let { rawTimeslotCount, acceptedSlotCount } = first;
  let stoppedEarly: ShowingAvailabilities["stoppedEarly"];
  let failure: unknown;
  for (let requests = 0; more && last && last < endKey; requests += 1) {
    if (requests >= MAX_FORWARD_REQUESTS) { stoppedEarly = "cap"; break; }
    if (Date.now() >= deadline) { stoppedEarly = "time"; break; }
    let next: ShowingAvailabilities;
    try {
      next = await fetchAvailabilitiesOnce(listableUid, keyToMMDDYYYY(addDaysKey(last, 1)), false, deadline);
    } catch (error) {
      stoppedEarly = "error";
      failure = error;
      break;
    }
    const reached = lastDate(next.days);
    if (reached <= last) break;
    days.push(...next.days.filter((day) => day.date > last && day.date <= endKey));
    last = reached;
    more = next.futureAvailabilitiesExist;
    rawTimeslotCount += next.rawTimeslotCount;
    acceptedSlotCount += next.acceptedSlotCount;
  }
  const merged = mergeDays(days);
  // With no time found yet, a failed request leaves the answer unknown, not "no times".
  if (stoppedEarly && !merged.some((day) => day.slots.length > 0)) throw failure ?? new Error(`AppFolio availabilities stopped early (${stoppedEarly}) before any time was found`);
  return { ...first, days: merged, futureAvailabilitiesExist: more, rawTimeslotCount, acceptedSlotCount, ...(stoppedEarly ? { stoppedEarly } : {}) };
}

/**
 * The open tour times from `startDateMMDDYYYY`. Without `daysAhead` it is one
 * window, which is all a booking needs for the chosen date.
 */
export async function fetchShowingAvailabilities(
  listableUid: string,
  startDateMMDDYYYY: string,
  findFirstAvailableDate = true,
  { daysAhead }: { daysAhead?: number } = {},
): Promise<ShowingAvailabilities> {
  const deadline = Date.now() + AVAILABILITY_TIME_LIMIT_MS;
  const first = await fetchFirstWindow(listableUid, startDateMMDDYYYY, findFirstAvailableDate, deadline);
  if (!daysAhead) return first;
  return readForward(listableUid, first, addDaysKey(mmddyyyyToKey(startDateMMDDYYYY), daysAhead - 1), deadline);
}

/**
 * AppFolio identity-verification gate. When a property manager enables IDV,
 * booking requires a Persona ID check we cannot proxy — callers must send the
 * visitor to the hosted page instead. Currently disabled for this database.
 */
export async function isIdentityVerificationEnabled(): Promise<boolean> {
  const res = await fetch(`${LISTINGS_BASE}/api/showings_identity_verifications/status`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`AppFolio IDV status failed: status ${res.status}`);
  const data = (await res.json()) as Json;
  return data.enabled === true;
}

export interface ShowingContactInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  listableUid: string;
  /**
   * Pre-sanitized visit source label (see lib/leadSource.ts). Defaults to
   * SHOWING_SOURCE — routes must sanitize before passing anything else.
   */
  source?: string;
}

export interface ShowingContactResult {
  guestCardId: string;
  /**
   * Bearer token from the X-JWT response header, when AppFolio issues one.
   * As of 2026-07-26 the endpoint no longer returns it — bookings authorize
   * via guest_card_id alone — but keep forwarding it if it ever reappears.
   */
  jwt: string | null;
  /**
   * True when AppFolio 422'd the campaign source label and the card was
   * accepted on the automatic retry with the default source — attribution
   * was lost but the booking went through. Routes log this loudly.
   */
  sourceDowngraded?: boolean;
}

/**
 * Diagnosis note appended to guest-card 422 failures. Verified live
 * 2026-08-04: a 422 with an empty body is AppFolio's new-prospect spam
 * throttle, not field validation or contract drift — after a burst of new
 * guest-card creations (e.g. rapid test submissions), ALL new-card creations
 * fail regardless of name/email/phone/source values, while submissions that
 * match an existing card (same email or phone) keep returning 201. The
 * throttle is keyed server-side (X-Forwarded-For is ignored) and wears off
 * on its own.
 */
export const GUEST_CARD_422_HINT =
  "422+empty body = AppFolio's new-prospect spam throttle (burst of new guest cards, often test submissions); " +
  "merges to existing cards still succeed; it wears off on its own — avoid rapid re-tests";

/**
 * Build a diagnosable error for a failed AppFolio response: status, content
 * type, request id, and a body snippet (even when empty — say so), so the
 * next contract drift is identifiable from production logs alone. An
 * optional hint annotates known failure signatures.
 */
export async function appfolioResponseError(
  label: string,
  res: Response,
  hint?: string,
): Promise<Error> {
  const detail = await res.text().catch(() => "");
  return new Error(
    `${label}: status ${res.status}` +
      ` content-type=${res.headers.get("content-type") ?? "none"}` +
      ` x-request-id=${res.headers.get("x-request-id") ?? "none"}` +
      ` body=${detail ? JSON.stringify(detail.slice(0, 300)) : "<empty>"}` +
      (hint ? ` hint=${JSON.stringify(hint)}` : ""),
  );
}

/**
 * Create the showing guest card (hosted page step 1). Identical endpoint and
 * source attribution to the existing lead guest-card push, but also captures
 * the guest_card_id the booking POST requires.
 *
 * NOTE: the endpoint requires a snake_case body — AppFolio's hosted client
 * snake_cases every request; camelCase now gets a bare 400 (empty body).
 */
export async function createShowingGuestCard(
  input: ShowingContactInput,
): Promise<ShowingContactResult> {
  // Same 422 trap as the lead guest-card push: a first name containing a
  // space is rejected outright, so split extra words into the last name.
  assertAppfolioWritesAllowed();
  const name = normalizeGuestCardName(input.firstName, input.lastName);
  const post = (source: string) =>
    fetch(`${LISTINGS_BASE}/api/guest_cards`, {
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
  const requestedSource = input.source ?? SHOWING_SOURCE;
  let res = await post(requestedSource);
  let sourceDowngraded = false;
  if (res.status === 422 && requestedSource !== SHOWING_SOURCE) {
    // Insurance against a campaign label AppFolio won't take: retry once
    // with the long-standing default so a bad label can never break a
    // booking. (The 2026-08-04 422 streak was NOT the label — see the
    // spam-throttle note below — but this retry is cheap and only fires on
    // 422 with a non-default source.)
    res = await post(SHOWING_SOURCE);
    sourceDowngraded = res.ok;
  }
  if (!res.ok) {
    throw await appfolioResponseError(
      "AppFolio showing guest card failed",
      res,
      res.status === 422 ? GUEST_CARD_422_HINT : undefined,
    );
  }
  const data = (await res.json().catch(() => ({}))) as Json;
  const guestCardId = data.guest_card_id ?? data.guestCardId;
  const jwt = res.headers.get("X-JWT");
  if (typeof guestCardId !== "string" && typeof guestCardId !== "number") {
    throw new Error("AppFolio showing guest card response missing guest_card_id");
  }
  return { guestCardId: String(guestCardId), jwt, sourceDowngraded };
}

export interface BookShowingInput {
  listableUid: string;
  guestCardId: string;
  /** Optional bearer token — sent only when the guest card issued one. */
  jwt?: string | null;
  /** Slot wall time exactly as returned by availabilities ("YYYY/MM/DD HH:mm"). */
  slotTime: string;
  agentId: number;
  durationMinutes: number;
}

export interface BookedShowing {
  /** ISO instant the showing starts. */
  startAt: string;
  /** ISO instant the showing ends. */
  endAt: string;
  /** Full property address AppFolio confirms for the appointment. */
  fullAddress: string | null;
  /** True only when AppFolio answered with the same start time. */
  confirmed: boolean;
}

/** AppFolio clearly refused, so nothing was booked. Any other failure leaves the outcome unknown. */
export class BookingRefused extends Error {}

/**
 * Book the showing (hosted page step 2 confirm). Sends exactly what the
 * hosted client sends: snake_case body, showing_type "In Person" (the hosted
 * page's non-virtual option). A Bearer JWT is attached only when the guest
 * card issued one (AppFolio stopped returning X-JWT on 2026-07-26; bookings
 * authorize via guest_card_id alone).
 */
export async function bookShowing(input: BookShowingInput): Promise<BookedShowing> {
  const start = slotTimeToDate(input.slotTime);
  const end = new Date(start.getTime() + input.durationMinutes * 60_000);
  assertAppfolioWritesAllowed();
  const res = await fetch(`${LISTINGS_BASE}/api/showings`, {
    method: "POST",
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(input.jwt ? { Authorization: `Bearer ${input.jwt}` } : {}),
    },
    body: JSON.stringify({
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      assigned_user_id: input.agentId,
      listable_uid: input.listableUid,
      guest_card_id: input.guestCardId,
      from_email: false,
      showing_type: "In Person",
    }),
  });
  if (!res.ok) {
    const error = await appfolioResponseError("AppFolio showing booking failed", res);
    if (res.status >= 400 && res.status < 500 && res.status !== 408) throw new BookingRefused(error.message);
    throw error;
  }
  const data = (await res.json().catch(() => ({}))) as Json;
  const showing = (data.showing ?? {}) as Json;
  // A real booking answered 201 with `start_at`; `showing.start_at` is kept as a second place.
  const returned = data.start_at ?? showing.start_at;
  return {
    confirmed: returnedStartTimes(returned).includes(start.getTime()),
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    fullAddress:
      typeof data.full_address === "string"
        ? data.full_address
        : typeof data.fullAddress === "string"
          ? data.fullAddress
          : null,
  };
}
