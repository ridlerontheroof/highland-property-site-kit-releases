/** The one list of public pages. The build, server-side render, sitemap, AI files and checks all read it. */
export function buildRouteTable(content) {
  const page = (path, label) => ({ path, label, kind: "page" });
  const group = (items, base, kind, label) => (items ?? []).map((item) => ({ path: `${base}/${item.slug}`, label: label(item), kind }));
  const routes = [
    page("/", "Home"),
    page("/floor-plans", "Floor Plans"),
    page("/amenities", "Amenities"),
    page("/neighborhood", "Neighborhood"),
    page("/gallery", "Gallery"),
    ...(content.fees ? [page("/fees", "Fees and Costs")] : []),
    ...(content.pets ? [page("/pet-policy", "Pet Policy")] : []),
    page("/faqs", "FAQs"),
    page("/contact", "Contact"),
    page("/knowledge", "Knowledge Center"),
    page("/blog", "Blog"),
    page("/neighborhood-guides", "Neighborhood Guides"),
    ...group(content.floorPlans, "/floor-plans", "floor-plan", (item) => item.name),
    ...group(content.knowledge, "/knowledge", "answer", (item) => item.title),
    ...group(content.blog, "/blog", "blog", (item) => item.title),
    ...group(content.neighborhoodGuides, "/neighborhood-guides", "neighborhood-guide", (item) => item.title),
  ];
  const paths = routes.map((route) => route.path);
  if (new Set(paths).size !== paths.length) throw new Error("Route table has duplicate paths");
  return routes;
}

export const markdownTwinPath = (routePath) => (routePath === "/" ? "/index.md" : `${routePath}.md`);
