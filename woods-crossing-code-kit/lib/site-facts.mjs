import { buildFeeSchedule, rentDisclosure } from "./fees/index.mjs";
import { buildPetPolicy } from "./pets/index.mjs";
import { buildRouteTable } from "./routes/index.mjs";

/**
 * Everything the pages and the AI-readable files say about routes, pets and
 * fees, worked out once from the selected config and content. A DRAFT build
 * may leave fees or pets out, and then those pages are not published.
 */
export function buildSiteFacts({ config, content, requireAll = true }) {
  if (requireAll && !content.pets) throw new Error("content manifest has no pets facts; the kit has no default pet policy or fees");
  if (requireAll && !content.fees) throw new Error("content manifest has no fees; the kit has no default amounts");
  const pets = content.pets ? buildPetPolicy({ config, content }) : null;
  const fees = content.fees ? buildFeeSchedule({ content, pets }) : null;
  const bedroomCounts = [...new Set((content.floorPlans ?? []).map((plan) => plan.beds))].sort((a, b) => a - b);
  const rentDisclosures = Object.fromEntries(
    fees ? bedroomCounts.map((beds) => [String(beds), rentDisclosure(content.fees, beds)]) : [],
  );
  return { routes: buildRouteTable(content), pets, fees, rentDisclosures };
}
