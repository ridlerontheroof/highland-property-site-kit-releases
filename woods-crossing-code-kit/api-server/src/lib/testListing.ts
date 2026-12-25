import type { AvailabilityPayload } from "./appfolio";
import { liveRun } from "./runMode";

/** The published site ignores listings with TEST in the title. Previews still show them. */
export const isTestListing = (unit: { marketingTitle: string | null }) => /\btest\b/i.test(unit.marketingTitle ?? "");

export const forSite = (payload: AvailabilityPayload): AvailabilityPayload =>
  liveRun() ? { ...payload, units: payload.units.filter((unit) => !isTestListing(unit)) } : payload;
