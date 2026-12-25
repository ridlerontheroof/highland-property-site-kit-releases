/** Closed dates and minimum notice come from the property config (KP-47). */
import { type ShowingDay, slotTimeToDate } from "./showings";

export function openDays(days: ShowingDay[], now = Date.now(), env = process.env): ShowingDay[] {
  const closed = new Set((env.TOUR_CLOSED_DATES ?? "").split(",").map((date) => date.trim().replaceAll("-", "/")).filter(Boolean));
  const notice = Math.max(0, Number(env.TOUR_MINIMUM_NOTICE_HOURS ?? 0) || 0) * 3_600_000;
  return days
    .filter((day) => !closed.has(day.date))
    .map((day) => ({ ...day, slots: day.slots.filter((slot) => slotTimeToDate(slot.time).getTime() >= now + notice) }));
}
