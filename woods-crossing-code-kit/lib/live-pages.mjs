/**
 * Pages that list live apartments. The build writes them without a list. The
 * static server draws them again for each visit with the current list, so a
 * visitor or crawler without JavaScript sees the same apartments (gate G10).
 */
export const LIVE_PAGE_KEYS = Object.freeze(["availableUnits", "floorPlans", "fees"]);
export const LIVE_DATA_ID = "live-apartments";

const ROOT = '<div id="root">', ROOT_END = "</div><!--/root-->";

export function livePagePaths(routes) {
  const plans = routes.filter((route) => route.kind === "floor-plan");
  return [...routes.filter((route) => LIVE_PAGE_KEYS.includes(route.key)), ...plans].map((route) => route.path);
}

/** The apartment number in an address under the available apartments page, or null. */
export function apartmentFromPath(urlPath, unitsPath) {
  if (!urlPath.startsWith(`${unitsPath}/`)) return null;
  const name = urlPath.slice(unitsPath.length + 1);
  return name && !name.includes("/") && !/\.(?:md|html|json|xml|txt)$/i.test(name) ? name : null;
}

export const apartmentPath = (unitsPath, name) => `${unitsPath}/${encodeURIComponent(name)}`;

/**
 * What to do with an apartment address. A listed one is shown. A real one that
 * is not listed goes, for now, to the available apartments, or to the floor
 * plans when none is open. When AppFolio cannot be read nothing is redirected.
 */
export function apartmentAnswer(state, { unitsPath, floorPlansPath }) {
  if (state?.state === "listed") return { status: 200 };
  if (state?.state === "not-listed") return { status: 302, location: state.anyOpen ? unitsPath : floorPlansPath };
  if (state?.state === "unknown") return { status: 404 };
  return { status: 503 };
}

/** Put a drawn page into the empty root of the site template. */
export function fillPage(template, html) {
  // Function replacements keep "$" in amounts from being read as a pattern.
  return template.replace(`${ROOT}</div>`, () => `${ROOT}${html}${ROOT_END}`);
}

/**
 * Replace the drawn part of a built page. `live` is `{ units, updatedAt }`, or
 * null when the list could not be read. The browser reads the same data from
 * the page, so what it draws first matches what the server sent.
 */
export function refillPage(page, html, live) {
  const start = page.indexOf(ROOT), end = page.lastIndexOf(ROOT_END);
  if (start < 0 || end < start) throw new Error("the built page has no marked root to refill");
  const data = JSON.stringify(live).replace(/</g, "\\u003c");
  return `${page.slice(0, start)}${ROOT}${html}${ROOT_END}<script type="application/json" id="${LIVE_DATA_ID}">${data}</script>${page.slice(end + ROOT_END.length)}`;
}
