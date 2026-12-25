/** Adds the live apartment list to /llms.txt and /llms-full.txt on each request. */
import { bedroomLabel, formatMoney } from "../fees/index.mjs";
import { priceFootnote } from "../prices/index.mjs";

export const LIVE_HEADING = "## Available Apartments (live)";

function unitLine(unit, rentDisclosures) {
  const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  const disclosure = isNumber(unit.bedrooms) ? rentDisclosures[String(unit.bedrooms)] : null;
  const details = [
    isNumber(unit.bedrooms) && bedroomLabel(unit.bedrooms),
    isNumber(unit.bathrooms) && `${unit.bathrooms} bath`,
    isNumber(unit.sqft) && `${unit.sqft.toLocaleString("en-US")} sq ft`,
    isNumber(unit.rent) ? `${formatMoney(unit.rent)}* per month${disclosure ? ` (${disclosure.replace(/\.$/, "").replace(/^P/, "p")})` : ""}` : "ask the leasing office for rent",
    unit.availableOn ? `available ${unit.availableOn}` : "ask the leasing office for the move-in date",
  ].filter(Boolean);
  return `- Apartment ${String(unit.unit).replace(/\s+/g, " ").trim()}: ${details.join(", ")}`;
}

/** `inventory` is `{ units, updatedAt }`, or null when the live list could not be read. */
export function renderLiveSection(inventory, { origin, contactPath, unitsPath, rentDisclosures = {}, timezone, feesPending = [], feesPath }) {
  const contact = `${origin}${contactPath}`;
  if (!inventory) return `${LIVE_HEADING}\n\nThe live apartment list is temporarily unavailable. This does not mean that no apartments are available. Check ${origin}${unitsPath} or contact the leasing office: ${contact}`;
  if (inventory.units.length === 0) return `${LIVE_HEADING}\n\nNo apartments are listed right now. Contact the leasing office to join the waitlist: ${contact}`;
  return `${LIVE_HEADING}\n\n${inventory.units.map((unit) => unitLine(unit, rentDisclosures)).join("\n")}\n\n${inventory.units.some((unit) => typeof unit.rent === "number") ? `${priceFootnote(inventory.updatedAt, timezone)}\n\n` : ""}${feesPending.length ? `A fee is being confirmed (${feesPending.join(", ")}). Fee list: ${origin}${feesPath}\n\n` : ""}Updated: ${inventory.updatedAt}`;
}

/** Placed before the first of these headings, so live homes come ahead of the reference material. */
const FOLLOWING_SECTION = /\n## (?:Primary pages|Floor Plan Layouts|Answers|Blog|Neighborhood Guides|Fact Reference)\n/;

export function insertLiveSection(baseText, section) {
  const at = baseText.search(FOLLOWING_SECTION);
  if (at < 0) return `${baseText.trimEnd()}\n\n${section}\n`;
  return `${baseText.slice(0, at).trimEnd()}\n\n${section}\n${baseText.slice(at)}`;
}

export async function fetchInventory(apiOrigin, { fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  try {
    const response = await fetchImpl(`${apiOrigin.replace(/\/+$/, "")}/api/availability`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return null;
    const payload = await response.json();
    if (!Array.isArray(payload?.units) || payload.units.some((unit) => !unit?.unit) || Number.isNaN(Date.parse(payload.updatedAt))) return null;
    const retired = typeof payload.interimRetired === "boolean" ? { interimRetired: payload.interimRetired } : {};
    return { units: payload.units, updatedAt: new Date(payload.updatedAt).toISOString(), ...retired };
  } catch {
    return null;
  }
}
