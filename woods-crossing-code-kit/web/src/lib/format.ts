import type { FloorPlan } from "../data/siteTypes";
import { siteFacts } from "../data/generated";

export const planPath = (plan: FloorPlan) => `${siteFacts.paths.floorPlans}/${plan.slug}`;
export const telHref = (phone: string) => `tel:${phone.replace(/[^+0-9]/g, "")}`;
export const longDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
export const planSize = (plan: { beds: number; baths: number; sqft: number }) =>
  `${plan.beds === 0 ? "Studio" : `${plan.beds} bed`}, ${plan.baths} bath, ${plan.sqft.toLocaleString("en-US")} sq ft`;
