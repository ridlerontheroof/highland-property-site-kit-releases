/**
 * One booking attempt from the page (KP-47). Returns "booked", "checking",
 * "preview", "slot_taken" or "not_booked". "checking" means it may be booked,
 * so the visitor is not offered another time.
 */
export const BEING_CHECKED = "Your tour is being checked. The leasing office will contact you to confirm it. Please do not book again.";

/** Answers that mean nothing was booked. */
const NOT_BOOKED = new Set(["booking_failed", "unit_not_listed", "intake_quota_reached", "intake_quota_unavailable", "invalid_submission", "contact_failed", "idv_required"]);

export async function bookTour({ post, payload, unit, slot, requestKey }) {
  const { type: _type, message: _message, ...contact } = payload;
  const { firstName, lastName, email, phone } = payload;
  let card;
  try {
    card = await post("/api/showings/contact", { ...contact, unit });
  } catch {
    return "not_booked";
  }
  const body = { requestKey, unit, guestCardId: card.guestCardId, jwt: card.jwt, slotTime: slot.time, agentId: slot.agentId, firstName, lastName, email, phone };
  // The same key is safe to send again: the server never books it twice.
  for (let tries = 0; tries < 2; tries += 1) {
    try {
      const result = await post("/api/showings/book", body);
      return result.status === "booked" ? "booked" : result.status === "preview" ? "preview" : "checking";
    } catch (error) {
      const code = error?.body?.error;
      if (code === "slot_taken") return "slot_taken";
      if (NOT_BOOKED.has(code)) return "not_booked";
      if (code === "in_progress") return "checking";
    }
  }
  return "checking";
}
