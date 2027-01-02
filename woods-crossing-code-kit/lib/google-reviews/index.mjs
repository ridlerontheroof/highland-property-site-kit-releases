/**
 * Optional live Google reviews page (KP-25, KP-30, STD-2026-3). Off by default.
 * Reviews come from Google's Places UI Kit in the visitor's browser. The kit
 * never copies, filters or stores them, and it makes no server call to Google.
 */
export const REVIEWS_CACHE_CONTROL = "public, max-age=300";
export const GOOGLE_MAPS_TERMS_URL = "https://maps.google.com/help/terms_maps/";
export const GOOGLE_PRIVACY_POLICY_URL = "https://policies.google.com/privacy";
/** Preflight warns when the recorded Google rating is older than a quarter. */
export const RATING_STALE_DAYS = 92;
/** Reviews show only when the recorded Google rating is this or higher (owner decision, 2027-01-01; replaces KP-30's "no rating gate"). */
export const MINIMUM_RATING = 4;
export const reviewsShown = (reviews) => reviews?.enabled === true && reviews.ratingAtOnboarding >= MINIMUM_RATING;

const PLACE_ID = /^[A-Za-z0-9_-]{10,256}$/, MAPS_CID = /^\d{1,30}$/, ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const BROWSER_KEY = /^[\x21-\x7e]{1,512}$/;

/** Added to the page policy on the reviews page only, never to the whole site. */
export const REVIEWS_CSP_SOURCES = Object.freeze({
  "script-src": ["https://maps.googleapis.com", "https://maps.gstatic.com"],
  "connect-src": ["https://places.googleapis.com", "https://maps.googleapis.com"],
  "img-src": ["https://*.googleusercontent.com", "https://maps.gstatic.com", "https://maps.googleapis.com"],
  "frame-src": ["https://*.google.com"],
  "style-src": ["https://fonts.googleapis.com"],
  "font-src": ["https://fonts.gstatic.com"],
});

export const isBrowserKey = (value) => typeof value === "string" && BROWSER_KEY.test(value.trim());

export function reviewsErrors(reviews) {
  if (reviews === undefined) return [];
  if (typeof reviews?.enabled !== "boolean") return ["reviews.enabled must be true or false"];
  if (!reviews.enabled) return [];
  const errors = [];
  if (!PLACE_ID.test(reviews.placeId ?? "")) errors.push("reviews.placeId must be the Google Place ID of this property");
  if (!MAPS_CID.test(reviews.mapsCid ?? "")) errors.push("reviews.mapsCid must be the numeric Google Maps CID of this property");
  if (reviews.ratingAtOnboarding !== undefined && !(reviews.ratingAtOnboarding >= 0 && reviews.ratingAtOnboarding <= 5)) errors.push("reviews.ratingAtOnboarding must be between 0 and 5");
  if (reviews.ratingCheckedOn !== undefined && !ISO_DATE.test(reviews.ratingCheckedOn)) errors.push("reviews.ratingCheckedOn must be YYYY-MM-DD");
  return errors;
}

export function reviewsWarnings(reviews, today) {
  if (!reviews?.enabled) return [];
  if (reviews.ratingAtOnboarding === undefined) return ["no Google rating is recorded in reviews.ratingAtOnboarding, so the reviews page is not shown"];
  if (!reviewsShown(reviews)) return [`the recorded Google rating of ${reviews.ratingAtOnboarding.toFixed(1)} is below ${MINIMUM_RATING.toFixed(1)}, so the reviews page is not shown`];
  if (!reviews.ratingCheckedOn) return ["reviews.ratingCheckedOn is not recorded"];
  const age = Math.floor((Date.parse(today) - Date.parse(reviews.ratingCheckedOn)) / 86_400_000);
  return age > RATING_STALE_DAYS ? [`the recorded Google rating is ${age} days old; check it again`] : [];
}

/** What the reviews page needs, or null while the module is off or the rating is too low. */
export function buildReviews({ config }) {
  const { reviews } = config;
  if (!reviewsShown(reviews)) return null;
  return {
    placeId: reviews.placeId,
    allReviewsUrl: `https://maps.google.com/maps?cid=${encodeURIComponent(reviews.mapsCid)}`,
    writeReviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(reviews.placeId)}`,
  };
}

/** Response of GET /api/reviews/config. The key is read at request time and is absent while the module is off. */
export function reviewsConfigResponse(reviews, browserKey) {
  if (!reviewsShown(reviews) || !isBrowserKey(browserKey)) return { enabled: false, mapsKey: null };
  return { enabled: true, mapsKey: browserKey.trim() };
}

/** Wording both legal pages must carry while the reviews page is on. */
export function googleMapsDisclosure(name) {
  return {
    privacy: { id: "google-maps-reviews", heading: "Google Maps and live reviews", body: [
      `Our Reviews page uses the Google Maps JavaScript API and Google Places UI Kit to display live Google reviews for ${name} directly in your browser. When that page loads, your browser requests content directly from Google, which may receive standard technical request data such as your IP address, browser and device details, and referring page. ${name} does not cache, filter, or edit those reviews. Google processes this data under the Google Privacy Policy (${GOOGLE_PRIVACY_POLICY_URL}), and use of Google Maps features on this site is subject to the Google Maps/Google Earth Additional Terms of Service (${GOOGLE_MAPS_TERMS_URL}).`,
    ] },
    terms: { id: "google-maps-terms", heading: "Google Maps and reviews", body: [
      `The live reviews feature for ${name} is powered by Google Maps Platform (Google Maps JavaScript API and Places UI Kit). Reviews are supplied live by Google without selection, filtering, or editing by the property. By using pages on this website that display Google Maps or Places UI Kit content, you agree to be bound by the Google Maps/Google Earth Additional Terms of Service (${GOOGLE_MAPS_TERMS_URL}) and acknowledge the Google Privacy Policy (${GOOGLE_PRIVACY_POLICY_URL}).`,
    ] },
  };
}

export function addReviewsCsp(policy) {
  const directives = new Map(policy.split(";").map((part) => part.trim().split(/\s+/)).filter(([name]) => name).map(([name, ...values]) => [name, values]));
  for (const [name, sources] of Object.entries(REVIEWS_CSP_SOURCES)) directives.set(name, [...new Set([...(directives.get(name) ?? ["'self'"]), ...sources])]);
  return [...directives].map(([name, values]) => [name, ...values].join(" ")).join("; ");
}
