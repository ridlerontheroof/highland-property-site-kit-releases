/**
 * Public addresses (KP-39). `standard` is the default for new properties.
 * `legacy` is the set shipped through kit-v2.0.x; a live site keeps it by
 * setting `routing.urlSet` to "legacy". The other set's address and every alias
 * become one-hop 301s that keep the query string.
 */
export const URL_SETS = Object.freeze(["standard", "legacy"]);

const PAGES = {
  home: ["/"],
  availableUnits: ["/available-units", "/available-units", ["/availability", "/units"]],
  floorPlans: ["/floorplans", "/floor-plans", ["/plans"]],
  amenities: ["/amenities"],
  neighborhood: ["/neighborhood", "/neighborhood", ["/location"]],
  gallery: ["/photogallery", "/gallery", ["/photo-gallery", "/photos"]],
  fees: ["/fees", "/fees", ["/fee-disclosure"]],
  petPolicy: ["/pet-policy", "/pet-policy", ["/pet-friendly", "/pets"]],
  faqs: ["/faqs", "/faqs", ["/faq"]],
  reviews: ["/reviews"],
  contact: ["/contact-us", "/contact"],
  scheduleTour: ["/scheduletour", "/schedule-a-tour"],
  residents: ["/tenant", "/residents", ["/resident-portal"]],
  knowledge: ["/knowledge"],
  blog: ["/blog"],
  neighborhoodGuides: ["/neighborhood-guides"],
  privacy: ["/privacypolicy", "/privacy-policy", ["/privacy"]],
  terms: ["/termsandconditions", "/terms", ["/terms-of-use", "/terms-and-conditions"]],
  accessibility: ["/accessibility", "/accessibility-statement"],
  sitemap: ["/sitemap", "/sitemap", ["/site-map"]],
};

export const PAGE_KEYS = Object.freeze(Object.keys(PAGES));

export function publicUrl(key, urlSet = "standard") {
  const [standard, legacy = standard, aliases = []] = PAGES[key];
  const path = urlSet === "legacy" ? legacy : standard;
  return { path, aliases: [standard, legacy, ...aliases].filter((address, index, all) => address !== path && all.indexOf(address) === index) };
}
