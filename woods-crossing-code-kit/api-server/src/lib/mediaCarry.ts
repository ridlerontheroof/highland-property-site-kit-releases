import { unitsWithUnreadMedia, type AvailabilityPayload } from "./appfolio";

/**
 * Keep a home's photos and listing text when one refresh could not read its
 * public listing page. Without this, a short outage on the listings host
 * strips the photos from homes that are still available. Rent, date and
 * status always come from the new refresh.
 */
export const MEDIA_CARRY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function carryUnreadMedia(
  payload: AvailabilityPayload,
  previous: AvailabilityPayload | null,
  readAt: ReadonlyMap<string, number>,
  now: number,
): { payload: AvailabilityPayload; readAt: Map<string, number>; carried: string[] } {
  const unread = unitsWithUnreadMedia(payload);
  const before = new Map(previous?.units.map((unit) => [unit.unit, unit]));
  const nextReadAt = new Map<string, number>();
  const carried: string[] = [];
  const units = payload.units.map((unit) => {
    if (!unread.has(unit.unit)) {
      nextReadAt.set(unit.unit, now);
      return unit;
    }
    const old = before.get(unit.unit);
    const at = readAt.get(unit.unit);
    if (!old || at === undefined || now - at > MEDIA_CARRY_MAX_AGE_MS) return unit;
    // A changed listing link means a new listing, so its old photos and text no longer apply.
    if (unit.listingUrl && unit.listingUrl !== old.listingUrl) return unit;
    nextReadAt.set(unit.unit, at);
    carried.push(unit.unit);
    return {
      ...unit,
      photoUrl: unit.photoUrl ?? old.photoUrl,
      listingUrl: unit.listingUrl ?? old.listingUrl,
      videoUrl: unit.videoUrl ?? old.videoUrl,
      photos: old.photos,
      details: old.details,
      marketingTitle: old.marketingTitle,
      description: old.description,
    };
  });
  return { payload: { ...payload, units }, readAt: nextReadAt, carried };
}
