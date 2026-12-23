import type { FloorPlan } from "../data/siteTypes";
import { siteFacts } from "../data/generated";

export const planPath = (plan: FloorPlan) => `${siteFacts.paths.floorPlans}/${plan.slug}`;
export const telHref = (phone: string) => `tel:${phone.replace(/[^+0-9]/g, "")}`;
export const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
/** AppFolio can leave a size out, so only the known parts are shown. */
export const planSize = (plan: { beds: number | null; baths: number | null; sqft: number | null }) =>
  [
    plan.beds !== null && (plan.beds === 0 ? "Studio" : `${plan.beds} bed`),
    plan.baths !== null && `${plan.baths} bath`,
    plan.sqft !== null && `${plan.sqft.toLocaleString("en-US")} sq ft`,
  ].filter(Boolean).join(", ");
