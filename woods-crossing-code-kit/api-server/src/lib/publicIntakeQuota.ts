import type { Request, Response } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { positiveIntFromEnv } from "./emailThrottle";

/**
 * Daily limits, per UTC day and shared by every server instance, on what the
 * public forms can create. The per-address rate limit alone does not stop
 * someone who rotates addresses. Bookings have their own limit, so a visitor
 * who already gave their details can still finish booking.
 */
const DAILY_MAX = {
  prospect: positiveIntFromEnv("PUBLIC_PROSPECT_DAILY_MAX", 30),
  booking: positiveIntFromEnv("PUBLIC_BOOKING_DAILY_MAX", 20),
} as const;
export type IntakeBudget = keyof typeof DAILY_MAX;
const DAY_MS = 86_400_000;

/**
 * Take one place in today's budget, before any provider call or write. A place
 * is not given back after a failure, because a timed-out provider may already
 * have made the change.
 */
export async function reservePublicIntake(budget: IntakeBudget, now = Date.now()): Promise<boolean> {
  const day = new Date(now).toISOString().slice(0, 10);
  const expiresAt = new Date(now + 2 * DAY_MS);
  const result = await db.execute(sql`
    INSERT INTO email_throttle_counters (key, count, expires_at)
    VALUES (${`public-intake:${budget}:${day}`}, 1, ${expiresAt})
    ON CONFLICT (key) DO UPDATE
      SET count = email_throttle_counters.count + 1
      WHERE email_throttle_counters.count < ${DAILY_MAX[budget]}
    RETURNING count
  `);
  return result.rows.length > 0;
}

/** True when the request may continue. Otherwise the response has been sent. */
export async function admitPublicIntake(req: Request, res: Response, budget: IntakeBudget): Promise<boolean> {
  try {
    if (await reservePublicIntake(budget)) return true;
  } catch (err) {
    // No per-process fallback: it would multiply the limit by the number of instances.
    req.log.error({ err, budget }, "Daily intake limit could not be checked; request refused");
    res.set("Retry-After", "60").status(503).json({ error: "intake_quota_unavailable" });
    return false;
  }
  req.log.warn({ budget }, "Daily intake limit reached; request refused");
  res.set("Retry-After", String(Math.ceil((DAY_MS - (Date.now() % DAY_MS)) / 1000))).status(429).json({ error: "intake_quota_reached" });
  return false;
}
