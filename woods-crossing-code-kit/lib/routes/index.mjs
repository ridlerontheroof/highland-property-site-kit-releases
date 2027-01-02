import { reviewsShown } from "../google-reviews/index.mjs";
import { publicUrl } from "./public-urls.mjs";

/** Pages in display order: key, label, and whether this property has something to show there (KP-44). */
function pages({ config, content }) {
  const has = (list) => (list?.length ?? 0) > 0;
  return [
    ["home", "Home", true],
    ["availableUnits", "Available Apartments", true],
    ["floorPlans", "Floor Plans", true],
    ["amenities", "Amenities", has(content.amenities)],
    ["neighborhood", "Neighborhood", has(content.neighborhood) || has(content.travelFacts)],
    ["gallery", "Photo Gallery", has(content.gallery)],
    ["fees", "Fees and Costs", Boolean(content.fees)],
    ["petPolicy", "Pet Policy", Boolean(content.pets)],
    ["faqs", "FAQs", has(content.faqs) || Boolean(config.leasing?.residentPortalUrl)],
    ["reviews", "Reviews", reviewsShown(config.reviews)],
    ["contact", "Contact", true],
    ["scheduleTour", "Schedule a Tour", config.scheduleTour?.enabled === true],
    ["residents", "Residents", Boolean(config.leasing?.residentPortalUrl)],
    ["knowledge", "Knowledge Center", has(content.knowledge)],
    ["blog", "Blog", has(content.blog)],
    ["neighborhoodGuides", "Neighborhood Guides", has(content.neighborhoodGuides)],
    ["privacy", "Privacy Policy", true],
    ["terms", "Terms of Use", true],
    ["accessibility", "Accessibility", true],
    ["sitemap", "Sitemap", true],
  ].filter(([, , published]) => published);
}

const COLLECTIONS = [
  ["floorPlans", "floor-plan", (item) => item.name],
  ["knowledge", "answer", (item) => item.title],
  ["blog", "blog", (item) => item.title],
  ["neighborhoodGuides", "neighborhood-guide", (item) => item.title],
];

/** The one list of public pages. The build, server-side render, navigation, sitemaps, AI files and checks all read it. */
export function buildRouteTable({ config, content }) {
  const urlSet = config.routing?.urlSet;
  const routes = pages({ config, content }).map(([key, label]) => ({ key, path: publicUrl(key, urlSet).path, label, kind: "page" }));
  for (const [key, kind, label] of COLLECTIONS) {
    const base = publicUrl(key, urlSet).path;
    routes.push(...(content[key] ?? []).map((item) => ({ path: `${base}/${item.slug}`, label: label(item), kind })));
  }
  const paths = routes.map((route) => route.path);
  if (new Set(paths).size !== paths.length) throw new Error("Route table has duplicate paths");
  return routes;
}

/** Address of each published page by key. A key is absent when the property has no such page. */
export const pagePaths = (routes) => Object.fromEntries(routes.filter((route) => route.key).map(({ key, path }) => [key, path]));

/** Every old address and the page it now lives at, in one hop. */
export function buildRedirects({ config, content, routes }) {
  const live = new Set(routes.map((route) => route.path)), redirects = {};
  const add = (from, to) => { if (!live.has(from)) redirects[from] = to; };
  for (const { key, path } of routes) {
    if (!key) continue;
    for (const alias of publicUrl(key, config.routing?.urlSet).aliases) {
      add(alias, path);
      for (const route of routes) if (route.path.startsWith(`${path}/`) && path !== "/") add(alias + route.path.slice(path.length), route.path);
    }
  }
  const moved = { ...redirects };
  for (const { from, to } of content.legacyRedirects) {
    if (live.has(from)) throw new Error(`legacy redirect ${from} is the address of a live page`);
    const [, address, rest] = to.match(/^([^?#]*)(.*)$/);
    const target = `${moved[address] ?? address}${rest}`;
    if (target.startsWith("/") && !live.has(target.replace(/[?#].*$/, "")) && !/\.[a-z0-9]+$/i.test(address)) throw new Error(`legacy redirect ${from} goes to ${to}, which is not a page on this site`);
    redirects[from] = target;
  }
  return redirects;
}

export const markdownTwinPath = (routePath) => (routePath === "/" ? "/index.md" : `${routePath}.md`);
