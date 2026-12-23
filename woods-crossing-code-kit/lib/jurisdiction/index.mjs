/**
 * City and state copy rules (STD-2026-5 and STD-2026-6), keyed only on the
 * property's configured address (nap.locality + nap.region). A site cannot opt
 * out with a flag: if the address matches, the rule runs on every built page.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const STATE_NAME_TO_ABBR = Object.freeze({
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", "district of columbia": "DC",
  florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID", illinois: "IL",
  indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA",
  maine: "ME", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN",
  mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI", wyoming: "WY",
});

const squash = (value) => String(value).trim().replace(/\s+/g, " ");

export function normalizeRegionCode(rawRegion) {
  if (typeof rawRegion !== "string") return null;
  const cleaned = squash(rawRegion);
  if (!cleaned) return null;
  return STATE_NAME_TO_ABBR[cleaned.toLowerCase()] ?? cleaned.toUpperCase();
}

export function normalizeLocality(rawLocality) {
  if (typeof rawLocality !== "string") return null;
  const cleaned = squash(rawLocality);
  return cleaned ? cleaned.toLowerCase() : null;
}

/** Throws when the city or state is missing, so a rule is never skipped silently. */
export function resolvePropertyLocation(config = {}) {
  const localityKey = normalizeLocality(config?.nap?.locality);
  const regionCode = normalizeRegionCode(config?.nap?.region);
  if (!localityKey || !regionCode) {
    const missing = [!localityKey && "nap.locality", !regionCode && "nap.region"].filter(Boolean);
    throw new Error(`City/state rule check failed: the property address is missing ${missing.join(" and ")}. Set both before running pre-publish checks.`);
  }
  return { locality: squash(config.nap.locality), localityKey, region: squash(config.nap.region), regionCode };
}

/**
 * Cook County, Illinois (Just Housing Amendment): applicants are told how they
 * are screened before they pay an application fee. The address decides, so a
 * wrong or missing county name cannot switch the rule off in these cities.
 */
const COOK_COUNTY_CITIES = new Set(["chicago", "evanston"]);
export function needsScreeningNotice(config) {
  if (normalizeRegionCode(config.nap?.region) !== "IL") return false;
  const county = String(config.legal?.countyName ?? "").trim().replace(/\s+county$/i, "").toLowerCase();
  return county === "cook" || COOK_COUNTY_CITIES.has(normalizeLocality(config.nap?.locality));
}

/** Without the notice a site in such a place would launch with nothing said before Apply. */
export function screeningNoticeErrors(config) {
  if (!needsScreeningNotice(config) || config.leasing?.preFeeScreeningNotice?.enabled === true) return [];
  return ["leasing.preFeeScreeningNotice must be on before launch: Cook County, Illinois requires the screening criteria to be shown before an application fee is paid"];
}

const BREED_ALT = `(?:${[
  "pit\\s*bulls?", "rottweilers?", "dobermans?(?:\\s+pinschers?)?", "german\\s+shepherds?",
  "siberian\\s+husk(?:y|ies)", "husk(?:y|ies)", "alaskan\\s+malamutes?", "malamutes?", "akitas?",
  "chow\\s*chows?", "chows?", "staffordshire\\s+(?:bull\\s+)?terriers?", "american\\s+staffordshire",
  "cane\\s+corsos?", "mastiffs?", "presa\\s+canarios?", "wolf\\s+hybrids?", "bull\\s+terriers?",
  "belgian\\s+malinois", "great\\s+danes?", "boxers?", "dalmatians?", "st\\.?\\s*bernards?",
].join("|")})`;

const NAMED_BREED_PREFIX = new RegExp(
  `\\b(?:no|not\\s+allowing|prohibit(?:s|ed|ing)?|ban(?:s|ned|ning)?|restrict(?:s|ed|ing)?|exclud(?:e|es|ed|ing)|disallow(?:s|ed|ing)?|except)\\s+(?:[a-z]+\\s+){0,3}${BREED_ALT}\\b`,
  "gi",
);
const NAMED_BREED_SUFFIX = new RegExp(
  `\\b${BREED_ALT}(?:(?:,|\\s+and|\\s+or)\\s+${BREED_ALT})*\\s+(?:are|is)?\\s*(?:not\\s+(?:allowed|permitted|accepted)|prohibited|restricted|banned|excluded|disallowed|ineligible)\\b`,
  "gi",
);

const EVANSTON_CITE = "(Evanston City Code 5-3-3-3(A)(13))";

/** STD-2026-5. "No breed restrictions" is also blocked; it needs separate approval. */
export const EVANSTON_BREED_RESTRICTION_PATTERNS = Object.freeze([
  {
    id: "no-breed-restrictions-claim",
    regex: /\b(?:no|without|zero)\s+(?:dog\s+|pet\s+)?breed\s+restrictions?\b/gi,
    remediation: "Remove \"no breed restrictions\" wording on this Evanston, IL site unless it was separately approved.",
  },
  {
    id: "breed-restrictions",
    regex: /\bbreed[\s-]+restrictions?\b/gi,
    remediation: `Remove all dog breed-restriction wording ${EVANSTON_CITE}.`,
  },
  {
    id: "restricted-prohibited-breeds",
    regex: /\b(?:restricted|prohibited|banned|excluded|disallowed|unapproved|ineligible)\s+(?:dog\s+|pet\s+)?breeds?\b/gi,
    remediation: `Remove references to restricted, prohibited, banned or excluded dog breeds ${EVANSTON_CITE}.`,
  },
  {
    id: "aggressive-dangerous-breeds",
    regex: /\b(?:no\s+)?(?:aggressive|dangerous|vicious)\s+(?:dog\s+|pet\s+)?breeds?\b/gi,
    remediation: `Remove "aggressive/dangerous/vicious breeds" wording ${EVANSTON_CITE}.`,
  },
  {
    id: "breed-list-policy-rules-limits",
    regex: /\bbreed[\s-]+(?:lists?|rules?|polic(?:y|ies)|bans?|limits?|limitations?|exclusions?|exceptions?|approvals?)\b/gi,
    skipIfNegated: true,
    remediation: `Remove breed list, rules, policy, ban, limit or exclusion wording ${EVANSTON_CITE}.`,
  },
  {
    id: "breed-slug",
    regex: /\bbreed-(?:and-weight-rules|rules|restrictions?|policy|list)\b/gi,
    remediation: `Remove or rename breed-restriction URL slugs ${EVANSTON_CITE}.`,
  },
  {
    id: "named-breed-prohibited-prefix",
    regex: NAMED_BREED_PREFIX,
    remediation: `Remove breed-specific dog exclusions ${EVANSTON_CITE}.`,
  },
  {
    id: "named-breed-prohibited-suffix",
    regex: NAMED_BREED_SUFFIX,
    remediation: `Remove breed-specific dog exclusions ${EVANSTON_CITE}.`,
  },
]);

/** STD-2026-6: every Illinois city. Welcoming, negated wording passes. */
export const ILLINOIS_PET_POLICY_PATTERNS = Object.freeze([
  {
    id: "il-breed-weight-size-restrictions-apply",
    regex: /\b(?:breed(?:\s+and\s+weight|\s+or\s+weight)?|weight(?:\s+and\s+breed|\s+or\s+breed)?|size)\s+(?:restrictions?|limits?|limitations?)(?:\s+(?:do\s+)?apply|\s+of\s+\d+\s*(?:lbs?|pounds?))?\b/gi,
    skipIfNegated: true,
    remediation: "Remove breed, weight or size restriction wording; the Illinois pet policy has no breed or weight limits.",
  },
  {
    id: "il-pound-weight-cap",
    regex: /\b(?:(?:dogs?|pets?)\s+)?(?:under\s+|up\s+to\s+|maximum\s+(?:weight\s+)?(?:of\s+)?|max(?:imum)?\s+)\d{1,3}\s*(?:lbs?\.?|pounds?)\b|\b\d{1,3}\s*(?:lbs?\.?|pounds?)\s+(?:weight\s+)?(?:limit|max(?:imum)?|cap)\b/gi,
    remediation: "Remove numeric pet weight limits; the Illinois pet policy has no weight limits.",
  },
  {
    id: "il-restricted-aggressive-breeds",
    regex: /\b(?:(?:restricted|prohibited|banned|excluded|disallowed|aggressive|dangerous|vicious)\s+(?:dog\s+|pet\s+)?breeds?|breed\s+(?:lists?|bans?|exclusions?))\b/gi,
    remediation: "Remove restricted or aggressive breed wording and breed lists.",
  },
  { id: "il-named-breed-excluded-prefix", regex: NAMED_BREED_PREFIX, remediation: "Remove breed-specific dog exclusions; every breed and size is welcome." },
  { id: "il-named-breed-excluded-suffix", regex: NAMED_BREED_SUFFIX, remediation: "Remove breed-specific dog exclusions; every breed and size is welcome." },
  {
    id: "il-pet-limit-not-two-combined",
    regex: /\b(?:(?:2|two)\s+cats?\s+and\s+(?:2|two)\s+dogs?|(?:2|two)\s+dogs?\s+and\s+(?:2|two)\s+cats?)\b/gi,
    remediation: "Use the Illinois limit: up to two pets per apartment in total, cats and dogs combined.",
  },
  {
    id: "il-pet-limit-other-than-two",
    regex: /\b(?:(?:up\s+to|maximum(?:\s+of)?|max(?:\s+of)?|limit(?:\s+of)?)\s+(?:1|one|3|three|4|four|5|five)\s+(?:pets?|cats?|dogs?)(?:\s+(?:per\s+apartment|total|allowed|maximum|max))?|(?:1|one|3|three|4|four|5|five)\s+(?:pets?|cats?|dogs?)\s+(?:maximum|max|limit|per\s+apartment))\b/gi,
    remediation: "Use the Illinois limit: up to two pets per apartment in total, cats and dogs combined.",
  },
  {
    id: "il-assistance-animals-charged-or-limited",
    regex: /\b(?:(?:assistance|service|emotional\s+support)\s+animals?|service\s+dogs?|esas?)\s+(?:must\s+pay|pay|require|are\s+subject\s+to|are\s+charged|count\s+toward|are\s+counted\s+toward|are\s+included\s+in)\s+(?:a\s+|the\s+)?(?:pet\s+(?:fees?|rent|deposits?|limits?)|two-pet\s+limit|breed\s+or\s+weight\s+limits?)|\b(?:pet\s+(?:fees?|rent|deposits?|limits?)|two-pet\s+limit)\s+(?:apply|applies)\s+to\s+(?:(?:assistance|service|emotional\s+support)\s+animals?|service\s+dogs?|esas?)\b/gi,
    remediation: "Assistance animals are not pets: pet fees, pet rent, deposits and pet limits never apply to them.",
  },
]);

function isNegated(text, start, end) {
  const before = text.slice(Math.max(0, start - 40), start).toLowerCase();
  const after = text.slice(end, end + 30).toLowerCase();
  return (
    /\b(?:no|without|zero|never|not|don['’]t\s+(?:have|set|impose|apply|enforce)|do\s+not\s+(?:have|set|impose|apply|enforce)|aren['’]t|are\s+not)\s+(?:any\s+)?(?:dog\s+|pet\s+|breed\s+or\s+|weight\s+or\s+)?$/.test(before) ||
    /^\s+(?:do\s+not|don['’]t|will\s+not|won['’]t|never)\s+apply\b/.test(after)
  );
}

export const CITY_RULES = Object.freeze([
  Object.freeze({
    id: "evanston-il-no-dog-breed-restrictions",
    standardId: "STD-2026-5",
    localityKey: "evanston",
    regionCode: "IL",
    legalBasis: "Evanston City Code 5-3-3-3(A)(13)",
    patterns: EVANSTON_BREED_RESTRICTION_PATTERNS,
  }),
]);

export const STATE_RULES = Object.freeze([
  Object.freeze({
    id: "illinois-pet-policy",
    standardId: "STD-2026-6",
    localityKey: null,
    regionCode: "IL",
    legalBasis: "Illinois pet policy standard",
    patterns: ILLINOIS_PET_POLICY_PATTERNS,
  }),
]);

export function getCityRulesForConfig(config = {}) {
  const location = resolvePropertyLocation(config);
  const rules = [...CITY_RULES, ...STATE_RULES].filter(
    (rule) => rule.regionCode === location.regionCode && (!rule.localityKey || rule.localityKey === location.localityKey),
  );
  return { location, rules };
}

function decodeBasicEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"').replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&mdash;|&ndash;/gi, " - ").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&");
}

/** Photo descriptions (alt text and figcaptions) are left out: a breed may be named there. */
export function extractReadableSurfacesFromHtml(html, page) {
  const surfaces = [];
  const add = (surface, text) => { if (text?.trim()) surfaces.push({ page, surface, text }); };
  add("title", decodeBasicEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""));
  for (const m of html.matchAll(/<meta\b[^>]*\bcontent="([^"]+)"[^>]*>/gi)) add("meta", decodeBasicEntities(m[1]));
  for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) add("json-ld", m[1]);
  add("slug", [...html.matchAll(/\bhref="([^"]+)"/gi)].map((m) => m[1]).join("\n"));
  const body = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|figcaption|title)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  add("html", decodeBasicEntities(body).replace(/\s+/g, " "));
  return surfaces;
}

export function evaluateCityRulesForSurfaces(config, surfaces = []) {
  const { location, rules } = getCityRulesForConfig(config);
  const violations = [];
  const seen = new Set();
  const expanded = surfaces.flatMap((entry) =>
    typeof entry.html === "string" ? extractReadableSurfacesFromHtml(entry.html, entry.page) : [entry]);
  for (const rule of rules) for (const { page, surface, text } of expanded) for (const pattern of rule.patterns) {
    for (const match of text.matchAll(pattern.regex)) {
      if (pattern.skipIfNegated && isNegated(text, match.index, match.index + match[0].length)) continue;
      const key = [rule.id, page, surface, pattern.id, match[0].toLowerCase()].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      violations.push({ page, surface, phrase: match[0], patternId: pattern.id, ruleId: rule.id, standardId: rule.standardId, legalBasis: rule.legalBasis, remediation: pattern.remediation });
    }
  }
  return { ok: violations.length === 0, location, rulesApplied: rules.map((rule) => rule.id), violations };
}

export function formatCityRuleError({ location, violations }) {
  return [
    `City/state rule check failed for ${location.locality}, ${location.regionCode} (${violations.length}):`,
    ...violations.map((v) => `- ${v.page} [${v.surface}] "${v.phrase}": ${v.standardId}, ${v.legalBasis}. ${v.remediation}`),
  ].join("\n");
}

export function assertCityRulesPass(config, surfaces = []) {
  const result = evaluateCityRulesForSurfaces(config, surfaces);
  if (!result.ok) throw new Error(formatCityRuleError(result));
  return result;
}

async function walk(directory) {
  const out = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

/** Scan every built page, Markdown twin and text file, and the paths themselves. */
export async function scanBuiltDirectoryForCityRules(config, publicDir) {
  const surfaces = [];
  for (const file of await walk(publicDir)) {
    const page = `/${path.relative(publicDir, file).split(path.sep).join("/")}`;
    if (!/\.(?:html|md|txt|xml|json)$/.test(page)) continue;
    const text = await readFile(file, "utf8");
    surfaces.push({ page, surface: "path", text: page });
    if (page.endsWith(".html")) surfaces.push({ page, html: text });
    else surfaces.push({ page, surface: "text", text: text.replace(/!\[[^\]]*\]\([^)]*\)/g, "") });
  }
  if (surfaces.length === 0) throw new Error(`City/state rule check found no built pages in ${publicDir}`);
  return { ...evaluateCityRulesForSurfaces(config, surfaces), filesScanned: surfaces.filter((entry) => entry.surface === "path").length };
}
