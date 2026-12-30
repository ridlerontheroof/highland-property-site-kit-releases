import { buildFeeSchedule, FEE_PENDING, rentDisclosure, withPendingSchedule } from "./fees/index.mjs";
import { buildFooter } from "./footer/index.mjs";
import { buildReviews } from "./google-reviews/index.mjs";
import { officeHoursText, openingHoursJsonLd } from "./hours/index.mjs";
import { buildScreeningNotice } from "./leasing/index.mjs";
import { buildLegalPages } from "./legal/index.mjs";
import { buildMotion } from "./motion/index.mjs";
import { buildPetPolicy } from "./pets/index.mjs";
import { isPreview } from "./publishing/index.mjs";
import { buildResidents } from "./residents/index.mjs";
import { buildRedirects, buildRouteTable, pagePaths } from "./routes/index.mjs";
import { buildTravel } from "./travel/index.mjs";

const NAV = [["availableUnits", "Availability"], ["floorPlans", "Floor Plans"], ["amenities", "Amenities"], ["neighborhood", "Neighborhood"], ["gallery", "Gallery"], ["fees", "Fees"], ["petPolicy", "Pets"], ["faqs", "FAQs"], ["contact", "Contact"]];

/**
 * Everything the pages and the AI-readable files say about a property, worked
 * out once from the selected config and the content that may be published
 * today. A DRAFT build may leave facts out, and then those pages are not
 * published.
 */
export function buildSiteFacts({ config, content, today, requireAll = true }) {
  if (requireAll && !content.pets) throw new Error("content manifest has no pets facts; the kit has no default pet policy or fees");
  if (requireAll && !content.fees) throw new Error("content manifest has no fees; the kit has no default amounts");
  const context = { slug: config.property.slug, today };
  const bedroomCounts = [...new Set((content.floorPlans ?? []).map((plan) => plan.beds))].sort((a, b) => a - b);
  const pets = content.pets ? buildPetPolicy({ config, content, today }) : null;
  const fees = content.fees ? buildFeeSchedule({ content, pets, context, bedroomCounts }) : null;
  const rentDisclosures = Object.fromEntries(
    fees ? bedroomCounts.map((beds) => [String(beds), rentDisclosure(withPendingSchedule(content.fees, context, bedroomCounts), beds)]) : [],
  );
  /** Fees the owner let the site launch without; each is said to be being confirmed. */
  const feesPending = (fees?.sections ?? []).flatMap((section) => section.lines).filter((line) => line.value === FEE_PENDING).map((line) => line.label);
  const routes = buildRouteTable({ config, content }), paths = pagePaths(routes), residents = buildResidents({ config });
  return {
    routes, paths, pets, fees, feesPending, rentDisclosures, residents,
    redirects: buildRedirects({ config, content, routes }),
    nav: NAV.filter(([key]) => paths[key]).map(([key, label]) => ({ href: paths[key], label })),
    faqs: [...content.faqs, ...(residents ? [residents.faq] : [])],
    officeHours: officeHoursText({ config, content }),
    hasTourUnit: Boolean(config.appfolio.tourUnitName || config.appfolio.tourUnitId),
    openingHours: openingHoursJsonLd(config.nap.hours) ?? null,
    legal: buildLegalPages({ config, content }),
    footer: buildFooter({ config, paths, year: today.slice(0, 4) }),
    travel: buildTravel(content),
    reviews: buildReviews({ config }),
    leadSource: config.appfolio.leadSourceDefault,
    applyUrl: config.leasing.applyUrl ?? null,
    screeningNotice: buildScreeningNotice(config.leasing),
    motion: buildMotion({ config }),
    showMap: config.maps?.enabled === true,
    preview: isPreview(config),
  };
}
