/** One real test booking, made by the owner, once for each property (KP-47). */
import { resolveTourUnitListableUid, listableUidFromListingUrl } from "./appfolio";
import { isTourUnitRequest } from "./tourUnit";
import { bookShowing, createShowingGuestCard, fetchShowingAvailabilities, propertyTodayMMDDYYYY, TOUR_DAYS_AHEAD } from "./showings";
import { openDays } from "./tourRules";
import { allowOwnerTestBooking } from "./runMode";
import { claimFlag, hasFlag } from "./siteFlags";
import { getAvailabilitySnapshot } from "../routes/availability";

export interface TestBookingInput { unit: string; time?: string; email?: string; phone?: string; confirm?: boolean }
const ALREADY = "The test booking has already been made for this property. It cannot run twice.";

export async function runTestBooking(input: TestBookingInput, say: (line: string) => void): Promise<"listed" | "booked" | "checking"> {
  if (await hasFlag("test-booking")) throw new Error(ALREADY);
  const match = isTourUnitRequest(input.unit) ? null : (await getAvailabilitySnapshot())?.units.find((unit) => unit.unit === input.unit);
  const listableUid = isTourUnitRequest(input.unit) ? await resolveTourUnitListableUid() : match?.listingUrl ? listableUidFromListingUrl(match.listingUrl) : null;
  if (!listableUid) throw new Error(`No posted AppFolio listing was found for "${input.unit}"`);
  const availabilities = await fetchShowingAvailabilities(listableUid, propertyTodayMMDDYYYY(), true, { daysAhead: TOUR_DAYS_AHEAD });
  const slots = openDays(availabilities.days).flatMap((day) => day.slots);
  if (!input.confirm || !input.time || !input.email || !input.phone) {
    for (const slot of slots.slice(0, 20)) say(slot.time);
    say("Nothing was booked. Run again with --time, --email, --phone and --confirm to make the one real test booking.");
    return "listed";
  }
  const slot = slots.find((entry) => entry.time === input.time);
  if (!slot) throw new Error(`"${input.time}" is not an open time`);
  // Taken before anything is written, and never given back.
  if (!(await claimFlag("test-booking"))) throw new Error(ALREADY);
  allowOwnerTestBooking();
  const card = await createShowingGuestCard({ firstName: "TEST", lastName: "Booking", email: input.email, phone: input.phone, listableUid });
  const booked = await bookShowing({ listableUid, guestCardId: card.guestCardId, jwt: card.jwt, slotTime: slot.time, agentId: slot.agentId, durationMinutes: availabilities.durationMinutes });
  say(booked.confirmed
    ? `Booked and confirmed for ${slot.time}. Cancel it in AppFolio when you have checked it.`
    : `AppFolio answered without the same start time. Check its calendar for ${slot.time} before relying on instant booking.`);
  return booked.confirmed ? "booked" : "checking";
}
