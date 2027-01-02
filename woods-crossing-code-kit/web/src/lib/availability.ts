/// <reference types="vite/client" />
import { useQuery } from "@tanstack/react-query";
import { dayAt } from "../../../lib/prices/index.mjs";
import { config } from "../data/generated";
import { longDate } from "./format";

export interface AvailableUnit {
  unit: string;
  bedrooms: number | null;
  bathrooms: number | null;
  sqft: number | null;
  rent: number | null;
  availableOn: string | null;
  photoUrl?: string | null;
  listingUrl?: string | null;
  videoUrl?: string | null;
  photos?: string[];
  details?: string[];
  marketingTitle?: string | null;
  description?: string | null;
}

export interface AvailabilityPayload {
  units: AvailableUnit[];
  updatedAt: string;
  /** False only while the server knows that no real apartment has ever been listed. */
  interimRetired?: boolean;
}

export const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
/** While the server is still collecting the list, it answers 503 and asks for another try in a few seconds. */
const RETRIES = 4, RETRY_DELAY_MS = 5000;
/** A list that came with the page is not asked for again right away. */
const FRESH_MS = 60_000;

export const AVAILABILITY_KEY = ["availability"];

/** "Available now" or "Available August 1, 2026". */
export function availableText(availableOn: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(availableOn)) return `Available ${availableOn}`;
  return availableOn <= dayAt(config.nap.timezone) ? "Available now" : `Available ${longDate(availableOn)}`;
}

export type ApartmentState = { name: string } & (
  | { state: "listed"; unit: AvailableUnit; updatedAt: string }
  | { state: "not-listed"; anyOpen: boolean }
  | { state: "unknown" }
  | { state: "unavailable" });

export const apartmentKey = (name: string) => ["apartment", name];

/** One apartment, read again each time a visitor opens it. */
export function useApartment(name: string) {
  return useQuery<ApartmentState>({
    queryKey: apartmentKey(name),
    queryFn: async () => {
      try {
        const res = await fetch(`${apiBase}/api/apartments/${encodeURIComponent(name)}`);
        const body = await res.json();
        return { name, ...(["listed", "not-listed", "unknown"].includes(body.state) ? body : { state: "unavailable" }) };
      } catch {
        return { name, state: "unavailable" };
      }
    },
    enabled: Boolean(name),
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useAvailability(enabled = true) {
  const query = useQuery<AvailabilityPayload>({
    queryKey: AVAILABILITY_KEY,
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/availability`);
      if (!res.ok) throw new Error("Failed to fetch availability");
      return res.json();
    },
    enabled,
    staleTime: FRESH_MS,
    retry: RETRIES,
    retryDelay: RETRY_DELAY_MS,
  });
  // An old list is never kept on screen once the server says it cannot show one.
  return query.isError ? { ...query, data: undefined } : query;
}

/** A unit belongs to the plan that has its exact bedrooms, bathrooms and size. */
export function unitsForPlan(units: AvailableUnit[] | undefined, plan: { beds: number; baths: number; sqft: number }) {
  return (units ?? []).filter((unit) => unit.bedrooms === plan.beds && unit.bathrooms === plan.baths && unit.sqft === plan.sqft);
}
