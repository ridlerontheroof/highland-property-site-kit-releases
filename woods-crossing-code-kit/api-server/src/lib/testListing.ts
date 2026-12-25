import type { AvailabilityPayload } from "./appfolio";
import { liveRun } from "./runMode";

/**
 * The published site ignores listings with TEST in the title, and holds back a
 * listing whose page has not been read yet, because its title is unknown.
 * Previews still show both.
 */
export const isTestListing = (unit: { marketingTitle: string | null }) => /\btest\b/i.test(unit.marketingTitle ?? "");

export const forSite = (payload: AvailabilityPayload, unconfirmed: ReadonlySet<string> = new Set()): AvailabilityPayload =>
  liveRun() ? { ...payload, units: payload.units.filter((unit) => !unconfirmed.has(unit.unit) && !isTestListing(unit)) } : payload;
