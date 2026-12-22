import { useQuery } from "@tanstack/react-query";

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

const apiBase = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export function useAvailability(enabled = true) {
  return useQuery<AvailabilityPayload>({
    queryKey: ["availability"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/availability`);
      if (!res.ok) throw new Error("Failed to fetch availability");
      return res.json();
    },
    enabled,
  });
}

/** A unit belongs to the plan that has its exact bedrooms, bathrooms and size. */
export function unitsForPlan(units: AvailableUnit[] | undefined, plan: { beds: number; baths: number; sqft: number }) {
  return (units ?? []).filter((unit) => unit.bedrooms === plan.beds && unit.bathrooms === plan.baths && unit.sqft === plan.sqft);
}
