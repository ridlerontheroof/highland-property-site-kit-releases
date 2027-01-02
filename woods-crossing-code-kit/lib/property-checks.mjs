import { shareImageErrors } from "./seo/share-image.mjs";
import { buildRouteTable } from "./routes/index.mjs";
/** Every config and content rule a property must meet. A draft may be incomplete; a launch may not. */
import { changeableAddressErrors } from "./page-guards/index.mjs";
import { feeProvenanceErrors, feeScheduleErrors } from "./fees/index.mjs";
import { footerErrors } from "./footer/index.mjs";
import { reviewsErrors, reviewsWarnings } from "./google-reviews/index.mjs";
import { hoursErrors } from "./hours/index.mjs";
import { screeningNoticeErrors } from "./jurisdiction/index.mjs";
import { leasingErrors } from "./leasing/index.mjs";
import { legalErrors } from "./legal/index.mjs";
import { motionErrors } from "./motion/index.mjs";
import { petPolicyErrors } from "./pets/index.mjs";
import { photoReviewErrors, photoReviewWarnings } from "./photo-review/index.mjs";
import { recheckItems, recheckReminders } from "./rechecks/index.mjs";
import { tourRuleErrors } from "./tour-rules/index.mjs";
import { interimPriceErrors, interimPriceWarnings } from "./prices/index.mjs";
import { heldArticles, isPreview, publishedContent, renterLanguageErrors } from "./publishing/index.mjs";
import { residentPortalErrors } from "./residents/index.mjs";
import { URL_SETS } from "./routes/public-urls.mjs";
import { sisterPropertyErrors } from "./seo/keyword-split.mjs";
import { buildSiteFacts } from "./site-facts.mjs";
import { trackingIdErrors } from "./tracking/index.mjs";
import { travelErrors, travelWarnings } from "./travel/index.mjs";

function switchErrors(config) {
  const errors = [];
  if (config.routing?.urlSet !== undefined && !URL_SETS.includes(config.routing.urlSet)) errors.push(`routing.urlSet must be ${URL_SETS.join(" or ")}`);
  if (config.siteMode !== undefined && !["live", "preview"].includes(config.siteMode)) errors.push("siteMode must be live or preview");
  for (const key of ["maps", "scheduleTour"]) if (config[key] !== undefined && typeof config[key]?.enabled !== "boolean") errors.push(`${key}.enabled must be true or false`);
  errors.push(...tourRuleErrors(config.scheduleTour));
  return errors;
}

function articleErrors(content, travelIds) {
  return [...content.knowledge, ...content.blog, ...content.neighborhoodGuides].flatMap((article) =>
    (article.travelFacts ?? []).filter((id) => !travelIds.has(id)).map((id) => `article ${article.slug} uses the travel fact ${id}, which is not in travelFacts`));
}

export function propertyErrors({ config, content, launching, today, registry }) {
  const errors = [
    ...switchErrors(config),
    ...hoursErrors(config.nap.hours),
    ...leasingErrors(config.leasing),
    ...residentPortalErrors({ config, launching }),
    ...legalErrors({ config, content, launching }),
    ...footerErrors(config.footer),
    ...reviewsErrors(config.reviews),
    ...motionErrors(config.motion),
    ...sisterPropertyErrors(config.seo),
    ...travelErrors(content.travelFacts, today),
    ...interimPriceErrors(content, today),
    ...articleErrors(content, new Set((content.travelFacts ?? []).map((fact) => fact.id))),
    ...(launching || content.fees ? feeScheduleErrors(content.fees, { slug: config.property?.slug, today }, [...new Set((content.floorPlans ?? []).map((plan) => plan.beds))]) : []),
    ...(launching || content.pets ? petPolicyErrors({ config, content, today }) : []),
  ];
  if (config.nap.hours && content.facts?.officeHours) errors.push("office hours are set twice; keep nap.hours and remove facts.officeHours from the content manifest");
  if (launching) {
    errors.push(...screeningNoticeErrors(config), ...shareImageErrors({ config, content }), ...feeProvenanceErrors(content), ...photoReviewErrors(content, today), ...changeableAddressErrors(buildRouteTable({ config, content }).map((route) => route.path)));
    if (isPreview(config)) errors.push("siteMode is preview; a test site can never launch");
    if (config.analytics.privacyWordingApproved !== true) errors.push("analytics.privacyWordingApproved must be true before launch");
    errors.push(...trackingIdErrors({ analytics: config.analytics, slug: config.property.slug, registry }), ...renterLanguageErrors(publishedContent(content, today)));
  }
  if (!errors.length) try { buildSiteFacts({ config, content: publishedContent(content, today), requireAll: launching, today }); } catch (error) { errors.push(error.message); }
  return errors;
}

/** Shown to the owner. None of these stops a build. */
export function propertyWarnings({ config, content, today, registry }) {
  return [
    ...travelWarnings(content.travelFacts, today),
    ...interimPriceWarnings(content, today),
    ...reviewsWarnings(config.reviews, today),
    ...photoReviewWarnings(content, today),
    ...recheckReminders(recheckItems({ config, content }), today).map(({ message }) => message),
    ...heldArticles(content, today).map((article) => `article "${article.title}" is ${article.hold ? "held" : `scheduled for ${article.publishOn}`} and will not be published`),
    ...(!config.leasing.applyUrl ? ["leasing.applyUrl is not set, so Apply opens the waitlist form when no apartment is listed"] : []),
    ...(config.scheduleTour?.enabled && !config.appfolio.tourUnitName && !config.appfolio.tourUnitId ? ["the tour page is on without appfolio.tourUnitName, so tours are sent to the leasing inbox and not booked"] : []),
    ...(!registry ? ["no analytics ID registry was given, so reused Google IDs cannot be found"] : []),
  ];
}
