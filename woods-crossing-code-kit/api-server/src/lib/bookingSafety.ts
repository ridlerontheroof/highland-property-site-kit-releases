import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { positiveIntFromEnv } from "./emailThrottle";
import { insertIfNew } from "./insertIfNew";

/** Booking safety (KP-47): one attempt per request key, one hold per time, one guest card per renter and apartment.
 * A renter is the same only when the email address AND the phone number both match. */
const HOLD_MS = 5 * 60_000;
const CLAIM_STALE_MS = 2 * 60_000;
const DAY_MS = 86_400_000;
const RENTER_DAILY_MAX = positiveIntFromEnv("RENTER_BOOKING_DAILY_MAX", 3);

const digest = (...parts: string[]) => createHash("sha256").update(parts.join("\n")).digest("hex");
const renter = (email: string) => email.trim().toLowerCase();
export interface Renter { email: string; phone: string }
/** Ten or more digits; a leading US country code does not make a different number. */
const digits = (phone: string) => phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
const cardKey = (who: Renter, listableUid: string) => digest(renter(who.email), digits(who.phone), listableUid);

export interface Attempt { status: "pending" | "booked" | "checking"; response: unknown }

/** Null when this request key is new and now belongs to the caller. */
export async function startAttempt(requestKey: string): Promise<Attempt | null> {
  if (await insertIfNew(sql`INSERT INTO booking_attempts (request_key, status) VALUES (${requestKey}, 'pending')`)) return null;
  const found = await db.execute(sql`SELECT status, response FROM booking_attempts WHERE request_key = ${requestKey}`);
  const row = found.rows[0] as { status: Attempt["status"]; response: string | null } | undefined;
  return row ? { status: row.status, response: row.response ? JSON.parse(row.response) : null } : { status: "pending", response: null };
}

export async function finishAttempt(requestKey: string, status: "booked" | "checking", response: unknown): Promise<void> {
  await db.execute(sql`UPDATE booking_attempts SET status = ${status}, response = ${JSON.stringify(response)} WHERE request_key = ${requestKey}`);
}

/** For an attempt that certainly booked nothing. */
export async function dropAttempt(requestKey: string): Promise<void> {
  await db.execute(sql`DELETE FROM booking_attempts WHERE request_key = ${requestKey}`);
}

export async function takeHold(slotKey: string, requestKey: string, now = Date.now()): Promise<boolean> {
  await db.execute(sql`DELETE FROM booking_holds WHERE slot_key = ${slotKey} AND expires_at < ${new Date(now)}`);
  return insertIfNew(sql`INSERT INTO booking_holds (slot_key, request_key, expires_at) VALUES (${slotKey}, ${requestKey}, ${new Date(now + HOLD_MS)})`);
}

export async function releaseHold(slotKey: string, requestKey: string): Promise<void> {
  await db.execute(sql`DELETE FROM booking_holds WHERE slot_key = ${slotKey} AND request_key = ${requestKey}`);
}

/** One renter may make only a few booking attempts in a day. */
export async function reserveRenterBooking(email: string, now = Date.now()): Promise<boolean> {
  const prefix = `booking-renter:${digest(renter(email))}:${new Date(now).toISOString().slice(0, 10)}`;
  // One row for each of the day's places; the throttle's sweep removes them when they expire.
  for (let place = 1; place <= RENTER_DAILY_MAX; place += 1) {
    if (await insertIfNew(sql`INSERT INTO email_throttle_counters (key, count, expires_at) VALUES (${`${prefix}:${place}`}, 1, ${new Date(now + 2 * DAY_MS)})`)) return true;
  }
  return false;
}

export class GuestCardBusy extends Error {}
/** Stored when AppFolio accepted a card without telling its number. */
const NO_NUMBER = "-";

/**
 * Create the guest card only if this renter has none for this apartment.
 * `needNumber` is for booking: a card saved without a number is sent again,
 * which AppFolio merges into the existing one.
 */
export async function guestCardOnce(
  who: Renter,
  listableUid: string,
  create: () => Promise<string | null>,
  { needNumber = false, now = Date.now() } = {},
): Promise<{ guestCardId: string | null; reused: boolean }> {
  const key = cardKey(who, listableUid);
  const claim = () => insertIfNew(sql`INSERT INTO renter_guest_cards (card_key, claimed_at) VALUES (${key}, ${new Date(now)})`);
  if (!(await claim())) {
    const found = await db.execute(sql`SELECT guest_card_id, claimed_at FROM renter_guest_cards WHERE card_key = ${key}`);
    const row = found.rows[0] as { guest_card_id: string | null; claimed_at: string | Date } | undefined;
    const number = row?.guest_card_id && row.guest_card_id !== NO_NUMBER ? row.guest_card_id : null;
    if (number || (row?.guest_card_id === NO_NUMBER && !needNumber)) return { guestCardId: number, reused: true };
    if (row && !row.guest_card_id && now - new Date(row.claimed_at).getTime() < CLAIM_STALE_MS) throw new GuestCardBusy("a guest card for this renter is being created");
  }
  try {
    const guestCardId = await create();
    await db.execute(sql`UPDATE renter_guest_cards SET guest_card_id = ${guestCardId ?? NO_NUMBER} WHERE card_key = ${key}`);
    return { guestCardId, reused: false };
  } catch (err) {
    await db.execute(sql`DELETE FROM renter_guest_cards WHERE card_key = ${key}`);
    throw err;
  }
}

/** A card AppFolio refused to book with is forgotten. */
export async function forgetGuestCard(who: Renter, listableUid: string): Promise<void> {
  await db.execute(sql`DELETE FROM renter_guest_cards WHERE card_key = ${cardKey(who, listableUid)}`);
}
