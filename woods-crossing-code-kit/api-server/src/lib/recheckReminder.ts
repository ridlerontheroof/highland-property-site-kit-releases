/**
 * Emails the operations inbox when the yearly check of a fee or policy comes
 * up: once 30 days before, and once when it is overdue. It runs when someone
 * visits, at most once a day, and never changes what the site shows.
 */
import { dayAt } from "../../../lib/prices/index.mjs";
import { recheckReminders, type RecheckItem } from "../../../lib/rechecks/index.mjs";
import { sendRecheckReminder } from "./email";
import { logger } from "./logger";
import { claimFlag, releaseFlag } from "./siteFlags";

let settings: { items: RecheckItem[]; timeZone: string } | null = null;
let lastDay = "";

export function configureRecheckReminder(next: { items: RecheckItem[]; timeZone: string }): void {
  settings = next;
  lastDay = "";
}

/** Never throws. Without a database nothing is sent, because a restart would send it again. */
export async function remindAboutRechecks(now = Date.now()): Promise<void> {
  if (!settings || !process.env.DATABASE_URL) return;
  const today = dayAt(settings.timeZone, now);
  if (today === lastDay) return;
  lastDay = today;
  for (const { status, dueOn, message } of recheckReminders(settings.items, today)) {
    if (status === "no-date") continue;
    const key = `recheck:${dueOn}:${status}` as const;
    try {
      if (!(await claimFlag(key))) continue;
      await sendRecheckReminder(message).catch(async (err) => { await releaseFlag(key); throw err; });
    } catch (err) {
      logger.warn({ err, dueOn }, "The yearly check reminder could not be sent; it is tried again tomorrow");
    }
  }
}
