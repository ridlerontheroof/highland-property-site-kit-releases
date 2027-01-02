/**
 * Starting prices (KP-49). A starting price is the lowest base rent of a listed
 * apartment of the plan, whatever its move-in date. Before the first real
 * listing, a property may show its own dated interim prices until they expire.
 * No price is ever written into structured data.
 */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isRent = (value) => typeof value === "number" && Number.isFinite(value) && value > 0;

export const dayAt = (timeZone, when = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(when));

const longDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

/** `when` is the time the list was read, or the date an interim price was checked. */
export const priceFootnote = (when, timeZone) => `*Prices checked on ${longDay(DATE.test(when) ? when : dayAt(timeZone, when))}`;

export const interimActive = (interim, today) => Boolean(interim) && interim.checkedOn <= today && today <= interim.expiresOn;

/**
 * One price per plan id, or null. `live` is the list the site has, or nothing
 * when it has none. Interim prices need the server to say that they are not
 * retired, so an unreadable list or an unknown state shows no price.
 */
export function startingPrices({ plans, live, interim, today, timeZone }) {
  const units = live?.units ?? [];
  const useInterim = Boolean(live) && units.length === 0 && live.interimRetired === false && interimActive(interim, today);
  const result = {};
  let fromLive = false, fromInterim = false;
  for (const plan of plans) {
    const rents = units.filter((unit) => unit.bedrooms === plan.beds && unit.bathrooms === plan.baths && unit.sqft === plan.sqft).map((unit) => unit.rent).filter(isRent);
    if (rents.length) { result[plan.id] = { amount: Math.min(...rents), interim: false }; fromLive = true; }
    else if (useInterim && isRent(interim.plans[plan.id])) { result[plan.id] = { amount: interim.plans[plan.id], interim: true }; fromInterim = true; }
    else result[plan.id] = null;
  }
  const checkedOn = fromLive || units.some((unit) => isRent(unit.rent)) ? dayAt(timeZone, live.updatedAt) : fromInterim ? interim.checkedOn : null;
  return { plans: result, checkedOn };
}

export function interimPriceErrors(content, today) {
  const interim = content.interimPrices;
  if (interim === undefined) return [];
  const errors = [], ids = new Set((content.floorPlans ?? []).map((plan) => plan.id));
  if (!DATE.test(interim?.checkedOn ?? "") || !DATE.test(interim?.expiresOn ?? "")) return ["interimPrices needs checkedOn and expiresOn dates (YYYY-MM-DD)"];
  if (interim.expiresOn <= interim.checkedOn) errors.push("interimPrices.expiresOn must be after checkedOn");
  if (interim.checkedOn > today) errors.push("interimPrices.checkedOn is in the future");
  const entries = Object.entries(interim.plans ?? {});
  if (!entries.length) errors.push("interimPrices.plans needs a price for at least one floor plan");
  for (const [id, amount] of entries) {
    if (!ids.has(id)) errors.push(`interimPrices names the floor plan "${id}", which does not exist`);
    if (!isRent(amount)) errors.push(`interimPrices for "${id}" must be an amount above 0`);
  }
  return errors;
}

export const interimPriceWarnings = (content, today) =>
  content.interimPrices && content.interimPrices.expiresOn < today ? [`interim prices expired on ${content.interimPrices.expiresOn} and are no longer shown`] : [];

const PRICE_KEYS = new Set(["price", "pricerange", "pricecurrency", "pricespecification", "lowprice", "highprice", "rent", "offers", "offer", "makesoffer"]);
const PRICE_TYPES = /^(?:(?:aggregate)?offer|offerforlease|offercatalog|(?:unit)?pricespecification|compoundpricespecification)$/i;

function priceFields(node, found) {
  if (Array.isArray(node)) node.forEach((item) => priceFields(item, found));
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (PRICE_KEYS.has(key.toLowerCase())) found.add(key);
      if (key === "@type") for (const type of [value].flat()) if (PRICE_TYPES.test(String(type))) found.add(`@type ${type}`);
      priceFields(value, found);
    }
  }
  return found;
}

/** Fails a build that puts a rent, a price or an Offer into structured data. */
export function structuredPriceErrors(pages) {
  return pages.flatMap(({ path, html }) => [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(([, text]) => {
    let data;
    try { data = JSON.parse(text); } catch { return [`${path} has structured data that cannot be read`]; }
    return [...priceFields(data, new Set())].map((field) => `${path} puts ${field} into structured data; prices are shown on the page only`);
  }));
}

/** Words that make an amount something other than the rent. */
const NOT_RENT = /\b(?:fees?|deposits?|pets?|dogs?|cats?|parking|garages?|storage|insurance|liability|coverage|utilit\w*|off|credit|discount|savings?|income|earn\w*|penalt\w*)\b/i;
const RENT = /\brent(?:s|al|als)?\b/i, PER_MONTH = /\b(?:from|starting|starts?|per month|a month|monthly)\b|\/\s*mo/i;

/** Does this text quote a monthly rent? A fee, a deposit or a pet rent is not one. */
export function quotesRent(text) {
  return String(text ?? "").split(/(?<=[.!?])\s+/).some((sentence) => {
    if (/\b(?:income|earn)\b/i.test(sentence)) return false;
    return [...sentence.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)/g)].some((match) => {
      const before = sentence.slice(0, match.index).split(/\$|[,;:]\s(?=.*\b(?:from|rent)\b)|\b(?:plus|and|with)\b/i).at(-1);
      const after = sentence.slice(match.index + match[0].length).split(/\$|[,;.]\s|\b(?:plus|and|with)\b/i)[0];
      const around = `${before} ${after}`;
      return !NOT_RENT.test(around) && (RENT.test(around) || (Number(match[1].replaceAll(",", "")) >= 500 && PER_MONTH.test(around)));
    });
  });
}

const strings = (node) => (typeof node === "string" ? [node] : node && typeof node === "object" ? Object.values(node).flatMap(strings) : []);

/**
 * Fails a build whose titles, descriptions, social previews or structured data
 * quote a rent: search engines and chats keep showing it after it changes.
 * The page itself and the files for AI tools may show it (owner, 2026-12-27).
 */
export function rentInSearchErrors(pages) {
  return pages.flatMap(({ path, html }) => {
    const found = [["title", html.match(/<title>([^<]*)<\/title>/i)?.[1]]];
    for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
      const name = tag.match(/\b(?:name|property)="([^"]*)"/i)?.[1] ?? "";
      if (/(?:^|:)(?:title|description|image:alt)$/i.test(name)) found.push([name, tag.match(/\bcontent="([^"]*)"/i)?.[1]]);
    }
    for (const [, text] of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try { found.push(...strings(JSON.parse(text)).map((value) => ["structured data", value])); } catch { /* structuredPriceErrors reports it */ }
    }
    return found.filter(([, value]) => quotesRent(value)).map(([where, value]) => `${path} quotes a rent in its ${where}: "${value.slice(0, 120)}"`);
  });
}
