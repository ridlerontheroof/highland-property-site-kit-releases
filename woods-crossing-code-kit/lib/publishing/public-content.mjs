/**
 * The content file also holds records for the owner: who approved a fee and
 * from what document, who looked at a photo, when something was checked. The
 * pages do not need them, so they never go into the files a visitor receives.
 */
export const INTERNAL_KEYS = Object.freeze(["approvedBy", "approvedOn", "reviewedBy", "reviewedAt", "bypasses", "facesAndPlates", "photoReviewRequired", "policyCheckedOn"]);
const internal = new Set(INTERNAL_KEYS);

const strip = (node) => Array.isArray(node) ? node.map(strip)
  : node && typeof node === "object" ? Object.fromEntries(Object.entries(node).flatMap(([key, value]) => (internal.has(key) ? [] : [[key, strip(value)]]))) : node;
/** A fee's source is a document such as the rent roll. The source of a travel time or an article is shown on the page. */
const withoutFeeSources = (node) => Array.isArray(node) ? node.map(withoutFeeSources)
  : node && typeof node === "object" ? Object.fromEntries(Object.entries(node).flatMap(([key, value]) => (key === "source" || key === "checkedOn" ? [] : [[key, withoutFeeSources(value)]]))) : node;

/** Takes the content file or the site facts. Returns a copy without the owner's records. */
export function publicContent(content) {
  const result = strip(content);
  for (const key of ["fees", "pets"]) if (result[key]) result[key] = withoutFeeSources(result[key]);
  return result;
}

export function internalRecordErrors(files) {
  return files.flatMap(([name, text]) => INTERNAL_KEYS.filter((key) => new RegExp(`["']?\\b${key}["']?\\s*:\\s*["'[{!tf]`).test(text)).map((key) => `${name} holds the owner's record "${key}", which visitors must not receive`));
}
