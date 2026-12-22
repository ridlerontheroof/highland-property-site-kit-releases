/// <reference types="vite/client" />
import { useQuery } from "@tanstack/react-query";
import { longDate } from "./format";

export interface AvailableUnit {
  unit: string;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  rent: number | null;
  availableOn: string;
  photoUrl?: string;
  listingUrl?: string;
  videoUrl?: string;
  photos?: string[];
  details?: string[];
  marketingTitle?: string;
  description?: string;
}

export interface AvailabilityPayload {
  units: AvailableUnit[];
  updatedAt: string;
}

export const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
/** While the server is still collecting the list, it answers 503 and asks for another try in a few seconds. */
const RETRIES = 4, RETRY_DELAY_MS = 5000;

/** "Available now" or "Available August 1, 2026". */
export function availableText(availableOn: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(availableOn)) return `Available ${availableOn}`;
  return Date.parse(availableOn) <= Date.now() ? "Available now" : `Available ${longDate(availableOn)}`;
}

export function useAvailability(enabled = true) {
  return useQuery<AvailabilityPayload>({
    queryKey: ["availability"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/availability`);
      if (!res.ok) throw new Error("Failed to fetch availability");
      return res.json();
    },
    enabled,
    retry: RETRIES,
    retryDelay: RETRY_DELAY_MS,
  });
}

/** A unit belongs to the plan that has its exact bedrooms, bathrooms and size. */
export function unitsForPlan(units: AvailableUnit[] | undefined, plan: { beds: number; baths: number; sqft: number }) {
  return (units ?? []).filter((unit) => unit.bedrooms === plan.beds && unit.bathrooms === plan.baths && unit.sqft === plan.sqft);
}
