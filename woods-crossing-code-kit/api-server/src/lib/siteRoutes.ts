import type { SiteRoute } from "../../../lib/routes/index.mjs";

/**
 * The public pages of the selected property. The runtime sets them once at
 * startup from the same route table the website is built from, so search
 * engine pings and page checks never name an address the site does not have.
 */
let routes: readonly SiteRoute[] = [];

export function configureSiteRoutes(next: readonly SiteRoute[]): void {
  routes = next;
}

export const sitePaths = (): string[] => routes.map((route) => route.path);

/** The address of a page by its key. Throws when the property has no such page. */
export function sitePath(key: string): string {
  const path = routes.find((route) => route.key === key)?.path;
  if (!path) throw new Error(`This site has no ${key} page`);
  return path;
}
