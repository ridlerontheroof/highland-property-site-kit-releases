/**
 * Property-branded showing scheduler routes.
 *
 * The web app's /schedule-showing page drives the same two-step flow as
 * AppFolio's hosted "Schedule a Showing" page through these proxies, so all
 * AppFolio calls (and unit → listable_uid resolution) stay server-side:
 *
 *   GET  /showings/slots   — live available time slots for a unit.
 *   POST /showings/book    — creates the guest card and books the appointment.
 *        The guest card number never leaves the server.
 *
 * Every AppFolio failure is explicit (4xx/5xx with a machine-readable code):
 * the page owns the designed fallback (standard lead capture + handoff to the
 * hosted AppFolio page), so nothing here falls back silently. Outcomes are
 * counted into a daily heartbeat so a drift in AppFolio's unofficial form
 * endpoints surfaces in the logs instead of silently stranding prospects.
 */
import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { listableUidFromListingUrl, resolveTourUnitListableUid } from "../lib/appfolio";
import { isTourUnitRequest } from "../lib/tourUnit";
import {
  bookShowing,
  BookingRefused,
  createShowingGuestCard,
  fetchShowingAvailabilities,
  hostedShowingsUrl,
  isIdentityVerificationEnabled,
  propertyTodayMMDDYYYY,
  TOUR_DAYS_AHEAD,
} from "../lib/showings";
import { db, leadsTable } from "@workspace/db";
import { DEFAULT_LEAD_SOURCE } from "../lib/leadSource";
import { saveLeadDetails } from "../lib/leadDelivery";
import { eq } from "drizzle-orm";
import { openDays } from "../lib/tourRules";
import { appfolioWritesAllowed } from "../lib/runMode";
import { dropAttempt, finishAttempt, forgetGuestCard, GuestCardBusy, guestCardOnce, releaseHold, reserveRenterBooking, startAttempt, takeHold } from "../lib/bookingSafety";
import { getAvailabilitySnapshot } from "./availability";
import { createDailyHeartbeat } from "../lib/dailyHeartbeat";
import { inspectSubmission, withoutBotGuardFields } from "../lib/botGuard";
import { recordAcceptedSubmission, recordBotRejection } from "../lib/botGuardAlert";
import {
  recordLiveShowingFailure,
  recordLiveShowingSuccess,
} from "../lib/showingLiveFailureAlert";
import { detectNearTermSkip, detectSlotFormatDrift } from "../lib/showingFormatAlert";
import { recordSlotsFetchFailure } from "../lib/showingSlotsFailureAlert";
import { auditRawSource, auditSourceLabel, sanitizeLeadSource } from "../lib/leadSource";
import { admitPublicIntake } from "../lib/publicIntakeQuota";
import { sendGeneralTourConfirmation, sendLeadNotification } from "../lib/email";

const router: IRouter = Router();

// Same throttle rationale as /leads: these endpoints create prospect records
// and calendar appointments in the leasing team's AppFolio, so keep any one
// client from flooding them.
const showingLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again in a minute." },
  // The limiter's counter is module-level; without this, test requests
  // accumulate across cases and unrelated tests start seeing 429s.
  skip: () => process.env.NODE_ENV === "test",
});

const heartbeat = createDailyHeartbeat({
  outcomes: [
    "slots_ok",
    // AppFolio sent timeslots but the parser accepted none — its slot format
    // drifted again. Distinct from slots_failed so the deploy-log heartbeat
    // shows silent filtering, not just hard fetch errors.
    "slots_degraded",
    // AppFolio's first_available_date pointed past days with real open slots
    // (2026-07-29 incident); the pipeline recovered them, but the
    // contradiction must show up in deploy logs.
    "slots_recovered",
    "slots_failed",
    "contact_ok",
    "contact_failed",
    "book_ok",
    "book_failed",
  ],
  message: "Showing scheduler heartbeat",
});

export function resetShowingHeartbeatForTests(): void {
  heartbeat.reset();
}

/**
 * Resolve an advertised unit to its posted listing UID, or null.
 *
 * The reserved "TOUR" token (the /schedule-a-tour "No specific apartment"
 * path) resolves to the dedicated tour unit's UID instead — that unit is
 * excluded from the availability feed by design (see lib/tourUnit.ts), so it
 * must be resolved via the Unit Directory report, never the snapshot.
 */
async function resolveListableUid(unit: string): Promise<string | null> {
  if (isTourUnitRequest(unit)) return resolveTourUnitListableUid();
  const snapshot = await getAvailabilitySnapshot();
  const match = snapshot?.units.find((u) => u.unit === unit);
  return match?.listingUrl ? listableUidFromListingUrl(match.listingUrl) : null;
}

/** AppFolio unit names can be as long as "1450 East 23rd St - Unit 12". */
const UnitQuery = z.string().min(1).max(60);

router.get("/showings/slots", showingLimiter, async (req, res) => {
  const parsed = UnitQuery.safeParse(req.query.unit);
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_unit" });
    return;
  }
  const unit = parsed.data;
  try {
    const listableUid = await resolveListableUid(unit);
    if (!listableUid) {
      // Not an AppFolio failure — the unit simply has no posted listing to
      // book against (e.g. pulled overnight). The page falls back to the
      // standard tour-request flow.
      res.status(404).json({ error: "unit_not_listed" });
      return;
    }
    const availabilities = await fetchShowingAvailabilities(listableUid, propertyTodayMMDDYYYY(), true, { daysAhead: TOUR_DAYS_AHEAD });
    // Loud drop detection: AppFolio sent slots but none parsed → format
    // drifted again. Error log + slots_degraded heartbeat + once-a-day
    // leasing alert email; the response still goes out (empty calendar) so
    // the page's designed lead-capture fallback keeps working.
    const degraded = detectSlotFormatDrift(req.log, Date.now(), availabilities, { unit });
    // Near-term days AppFolio's jump hint would have hidden were recovered
    // and ARE in the response — but the contradiction alarms loudly (error
    // log + slots_recovered heartbeat + once-a-day alert email).
    const recovered = detectNearTermSkip(req.log, Date.now(), availabilities, { unit });
    heartbeat.record(
      req.log,
      Date.now(),
      degraded ? "slots_degraded" : recovered ? "slots_recovered" : "slots_ok",
    );
    const {
      rawTimeslotCount: _raw,
      acceptedSlotCount: _accepted,
      nearTermRecovery: _recovery,
      stoppedEarly,
      ...publicAvailabilities
    } = availabilities;
    if (stoppedEarly) req.log.warn({ unit, stoppedEarly, days: availabilities.days.length }, "Later tour days could not all be read; showing the times found");
    res.json({
      unit,
      hostedUrl: hostedShowingsUrl(listableUid),
      ...publicAvailabilities,
      days: openDays(publicAvailabilities.days),
    });
  } catch (err) {
    heartbeat.record(req.log, Date.now(), "slots_failed");
    // Real AppFolio slot-fetch failure (invalid-unit 400s and unlisted-unit
    // 404s never reach here) — count it toward the windowed slots-outage
    // escalation (3+ real-visitor failures in 10 minutes → one throttled
    // alert email). Fire-and-forget: a DB or mail outage must never affect
    // the response.
    void recordSlotsFetchFailure(req.log, Date.now(), {
      unit,
      message: (err as Error).message,
    });
    req.log.error({ err, unit }, "Showing slot fetch failed; page will use lead-capture fallback");
    res.status(502).json({ error: "slots_unavailable" });
  }
});

const BookBody = z.object({
  /** One key for each attempt: sending it again never books twice. */
  requestKey: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  unit: UnitQuery,
  slotTime: z.string().regex(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}$/),
  agentId: z.number().int().positive(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email().max(200),
  phone: z.string().min(1).max(30).refine((value) => {
    const count = value.replace(/\D/g, "").length;
    return count >= 10 && count <= 15;
  }, "invalid phone"),
  // Visit-scoped attribution label from the web app (UTM capture). Loose cap
  // here; sanitizeLeadSource() is the real gate and falls back to the default.
  source: z.string().max(200).optional(),
});
type Booking = z.infer<typeof BookBody>;

type Log = { error: (o: object, msg: string) => void };

/**
 * The leasing team hears about a booking that needs a look. It is stored as a
 * lead, so it is emailed, retried and shown in the health check like any other.
 * When the database fails, the email is still sent directly and logged.
 */
async function tellLeasing(log: Log, input: Booking, message: string): Promise<void> {
  const source = sanitizeLeadSource(input.source);
  const details = { unit: input.unit, source: source === DEFAULT_LEAD_SOURCE ? null : source };
  const lead = { type: "tour", firstName: input.firstName, lastName: input.lastName, email: input.email, phone: input.phone, message, preferredDate: input.slotTime };
  let row: { id: number } | undefined;
  try {
    [row] = await db.insert(leadsTable).values(lead).returning();
    await saveLeadDetails(row!.id, details);
  } catch (err) {
    log.error({ err, unit: input.unit, slotTime: input.slotTime }, "The database could not store a booking notice; emailing leasing directly");
  }
  const sent = await sendLeadNotification({ ...lead, ...details, createdAt: new Date() });
  if (!sent) {
    log.error({ leadId: row?.id, unit: input.unit, slotTime: input.slotTime }, row ? "A booking notice could not be emailed yet; it will be retried" : "A booking notice was neither stored nor emailed; check the AppFolio calendar");
    return;
  }
  if (!row) return;
  await db.update(leadsTable).set({ notifiedAt: new Date() }).where(eq(leadsTable.id, row.id))
    .catch((err: unknown) => log.error({ err, leadId: row!.id }, "Sent a booking notice but could not record it"));
}

const beingChecked = (input: Booking) => `BOOKING BEING CHECKED. AppFolio did not confirm this tour: ${input.slotTime}, apartment ${input.unit}. Check the AppFolio calendar, then contact the renter.`;

router.post("/showings/book", showingLimiter, async (req, res) => {
  // Invisible bot check (honeypot + fill-time) before anything creates an
  // AppFolio guest card.
  const verdict = inspectSubmission(req.body);
  if (verdict.bot) {
    req.log.warn({ reason: verdict.reason }, "Rejected bot booking submission");
    void recordBotRejection(req.log, Date.now(), "showing_contact", verdict.reason);
    res.status(400).json({ error: "invalid_submission" });
    return;
  }
  const parsed = BookBody.safeParse(withoutBotGuardFields(req.body));
  if (!parsed.success) {
    res.status(400).json({ error: "invalid_submission" });
    return;
  }
  const input = parsed.data;
  // A preview or test run reads real times and never writes.
  if (!appfolioWritesAllowed()) {
    res.status(200).json({ status: "preview" });
    return;
  }
  const slotKey = `${input.agentId}|${input.slotTime}`;
  let claimed = false, held = false, sent = false;
  /** Gives up an attempt that certainly booked nothing. */
  const undo = async () => {
    if (held) await releaseHold(slotKey, input.requestKey);
    if (claimed) await dropAttempt(input.requestKey);
  };
  /** After AppFolio has been asked, a database fault must not hide the booking from leasing. */
  const record = async (status: "booked" | "checking", response: unknown, message?: string) => {
    let stored = true;
    await finishAttempt(input.requestKey, status, response).catch((err) => {
      stored = false;
      req.log.error({ err, unit: input.unit, slotTime: input.slotTime }, "The database failed after the AppFolio booking call");
    });
    if (message) await tellLeasing(req.log, input, message);
    else if (!stored) await tellLeasing(req.log, input, `BOOKED IN APPFOLIO, BUT NOT RECORDED BY THE WEBSITE: ${input.slotTime}, apartment ${input.unit}. Check the AppFolio calendar.`);
  };
  try {
    const earlier = await startAttempt(input.requestKey);
    if (earlier) {
      if (earlier.status === "booked") res.status(201).json(earlier.response);
      else if (earlier.status === "checking") res.status(202).json({ status: "checking" });
      else res.status(409).json({ error: "in_progress" });
      return;
    }
    claimed = true;
    const listableUid = await resolveListableUid(input.unit);
    if (!listableUid) {
      await undo();
      res.status(404).json({ error: "unit_not_listed" });
      return;
    }
    // Re-fetch availabilities for the slot's date: confirms the slot is still
    // open (someone else may have just taken it) and supplies the current
    // appointment duration the booking needs.
    const [y, mo, d] = input.slotTime.slice(0, 10).split("/");
    const availabilities = await fetchShowingAvailabilities(listableUid, `${mo}/${d}/${y}`, false);
    const day = openDays(availabilities.days).find((day) => day.date === input.slotTime.slice(0, 10));
    const slot = day?.slots.find((s) => s.time === input.slotTime && s.agentId === input.agentId);
    held = Boolean(slot) && (await takeHold(slotKey, input.requestKey));
    if (!held) {
      await undo();
      heartbeat.record(req.log, Date.now(), "book_failed");
      req.log.warn({ unit: input.unit, slotTime: input.slotTime }, "Showing slot no longer available");
      res.status(409).json({ error: "slot_taken" });
      return;
    }
    // If the manager ever turns on identity verification, booking requires a
    // Persona ID check we cannot proxy. A status-probe failure must not block
    // the flow; booking itself still fails loudly if IDV really gates it.
    const idvEnabled = await isIdentityVerificationEnabled().catch((err) => {
      req.log.warn({ err }, "Showing IDV status probe failed; assuming disabled");
      return false;
    });
    if (idvEnabled) {
      await undo();
      heartbeat.record(req.log, Date.now(), "contact_failed");
      req.log.error({ unit: input.unit }, "AppFolio identity verification is now enabled — embedded scheduler cannot book");
      res.status(409).json({ error: "idv_required", hostedUrl: hostedShowingsUrl(listableUid) });
      return;
    }
    if (!(await reserveRenterBooking(input.email))) {
      await undo();
      res.status(429).json({ error: "intake_quota_reached" });
      return;
    }
    if (!(await admitPublicIntake(req, res, "prospect")) || !(await admitPublicIntake(req, res, "booking"))) {
      await undo();
      return;
    }
    const source = sanitizeLeadSource(input.source);
    req.log.info({ unit: input.unit, rawSource: auditRawSource(input.source), sourceLabel: auditSourceLabel(source) }, "Lead-source attribution (showing booking)");
    let jwt: string | null = null;
    let guestCardId: string;
    try {
      const card = await guestCardOnce(input, listableUid, async () => {
        const created = await createShowingGuestCard({ firstName: input.firstName, lastName: input.lastName, email: input.email, phone: input.phone, listableUid, source });
        jwt = created.jwt;
        if (created.sourceDowngraded) req.log.error({ unit: input.unit, source }, "AppFolio rejected the campaign source label; guest card created with the default source instead");
        return created.guestCardId;
      }, { needNumber: true });
      guestCardId = card.guestCardId!;
    } catch (err) {
      await undo();
      if (err instanceof GuestCardBusy) {
        res.status(409).json({ error: "in_progress" });
        return;
      }
      heartbeat.record(req.log, Date.now(), "contact_failed");
      void recordLiveShowingFailure(req.log, Date.now(), { step: "guest card", message: (err as Error).message });
      req.log.error({ err, unit: input.unit }, "Showing guest card failed");
      res.status(502).json({ error: "contact_failed" });
      return;
    }
    heartbeat.record(req.log, Date.now(), "contact_ok");
    void recordAcceptedSubmission(req.log, Date.now(), "showing_contact");
    let booked: Awaited<ReturnType<typeof bookShowing>> | null = null;
    sent = true;
    try {
      booked = await bookShowing({ listableUid, guestCardId, jwt, slotTime: input.slotTime, agentId: input.agentId, durationMinutes: availabilities.durationMinutes });
    } catch (err) {
      if (err instanceof BookingRefused) {
        sent = false;
        await forgetGuestCard(input, listableUid);
        throw err;
      }
      req.log.error({ err, unit: input.unit, slotTime: input.slotTime }, "No clear answer from AppFolio; the booking is being checked");
    }
    if (!booked?.confirmed) {
      heartbeat.record(req.log, Date.now(), "book_failed");
      void recordLiveShowingFailure(req.log, Date.now(), { step: "booking", message: "AppFolio did not confirm the start time" });
      // The hold stays until it expires, so nobody else takes a time that may be booked.
      await record("checking", null, beingChecked(input));
      res.status(202).json({ status: "checking" });
      return;
    }
    const { confirmed: _confirmed, ...appointment } = booked;
    const response = { status: "booked", ...appointment };
    await record("booked", response);
    heartbeat.record(req.log, Date.now(), "book_ok");
    void recordLiveShowingSuccess(req.log);
    // General-path bookings get the site's own property-branded confirmation
    // (fire-and-forget — a mail failure never affects the booking AppFolio
    // already made). Unit-specific bookings are untouched by design.
    //
    // Gated on GENERAL_TOUR_CONFIRMATION_EMAIL=1 (default off): AppFolio's
    // own auto-emails for this path already carry the Highland corporate
    // template; enabling this before the leasing team updates the AppFolio
    // Communication settings would send three emails to every general-tour
    // prospect. Flip the flag once AppFolio templates are updated.
    if (process.env.GENERAL_TOUR_CONFIRMATION_EMAIL === "1" && isTourUnitRequest(input.unit)) {
      void sendGeneralTourConfirmation({ firstName: input.firstName, lastName: input.lastName, email: input.email, slotTime: input.slotTime });
    }
    req.log.info({ unit: input.unit, startAt: booked.startAt }, "Booked showing in AppFolio scheduler");
    res.status(201).json(response);
  } catch (err) {
    heartbeat.record(req.log, Date.now(), "book_failed");
    req.log.error({ err, unit: input.unit, slotTime: input.slotTime }, "Showing booking failed");
    // Once the booking request has left, the outcome is unknown until it is checked.
    if (sent) {
      await tellLeasing(req.log, input, beingChecked(input));
      res.status(202).json({ status: "checking" });
      return;
    }
    // Real AppFolio call failure — slot-taken races (409 above) are normal
    // visitor traffic and deliberately don't count toward the escalation.
    void recordLiveShowingFailure(req.log, Date.now(), { step: "booking", message: (err as Error).message });
    await undo().catch((cause) => req.log.error({ err: cause }, "A failed booking attempt could not be cleared"));
    res.status(502).json({ error: "booking_failed" });
  }
});

export default router;
