/** Shapes of the generated property data. The values live in generated.ts. */
export interface FeeLine { id: string; label: string; value: string; note: string | null }
export interface Faq { question: string; answer: string }

export interface PetPolicy {
  standard: string | null;
  accepted: boolean;
  title: string;
  description: string;
  headline: string;
  intro: string;
  points: string[];
  faqs: Faq[];
  feeLines: FeeLine[];
  assistanceAnimalNote: string;
  cityLicense: string | null;
  dogAmenities: string[];
  offLeashAreas: string[];
}

export interface FeeSchedule {
  confirmedOn: string;
  pricingRule: string;
  sections: Array<{ id: string; heading: string; lines: FeeLine[]; note: string | null }>;
  includedInRent: string[];
  residentPaidUtilities: string[];
  faqs: Faq[];
}

export type PageKey =
  | "home" | "availableUnits" | "floorPlans" | "amenities" | "neighborhood" | "gallery" | "fees" | "petPolicy" | "faqs" | "reviews"
  | "contact" | "scheduleTour" | "residents" | "knowledge" | "blog" | "neighborhoodGuides" | "privacy" | "terms" | "accessibility" | "sitemap";
type AlwaysPublished = "home" | "availableUnits" | "floorPlans" | "contact" | "privacy" | "terms" | "accessibility" | "sitemap";
/** Address of each published page. A missing key means this property has no such page, so do not link to it. */
export type PagePaths = Record<AlwaysPublished, string> & Partial<Record<Exclude<PageKey, AlwaysPublished>, string>>;

export interface SiteRoute { key?: PageKey; path: string; label: string; kind: string }

export interface Residents {
  portalUrl: string;
  navLabel: string;
  title: string;
  description: string;
  intro: string;
  buttonLabel: string;
  items: Array<{ title: string; text: string }>;
  faq: Faq;
}

export interface LegalSection { id: string; heading: string; body: string[]; bullets?: string[]; afterBullets?: string[] }
export interface LegalPage { title: string; description: string; sections: LegalSection[] }
export type LegalPageKey = "privacy" | "terms" | "accessibility";

export interface TravelFact {
  id: string;
  place: string;
  mode: string;
  minutes: number;
  distance?: string;
  source: string;
  measuredOn: string;
  category?: string;
  time: string;
}

export interface Reviews { placeId: string; allReviewsUrl: string; writeReviewUrl: string }

export interface SiteFacts {
  routes: SiteRoute[];
  paths: PagePaths;
  redirects: Record<string, string>;
  nav: Array<{ href: string; label: string }>;
  pets: PetPolicy | null;
  fees: FeeSchedule | null;
  /** Required monthly charges on top of rent, keyed by bedroom count. */
  rentDisclosures: Record<string, string | null>;
  residents: Residents | null;
  faqs: Faq[];
  officeHours: string | null;
  hasTourUnit: boolean;
  feesPending: string[];
  openingHours: object[] | null;
  legal: { approved: boolean; effectiveDate: string | null; pages: Record<LegalPageKey, LegalPage> };
  footer: { theme: "dark" | "light"; ownership: string | null; year: string; copyright: string; legalLinks: Array<{ href: string; label: string }> };
  travel: { facts: TravelFact[]; transit: TravelFact[]; nearby: TravelFact[] } | null;
  reviews: Reviews | null;
  /** The site's own name in AppFolio, such as "Website (ExampleProperty)". */
  leadSource: string;
  applyUrl: string | null;
  screeningNotice: { heading: string; body: string; linkHref: string | null; linkLabel: string | null } | null;
  motion: Record<"curtain" | "magneticCta" | "menuFromButton" | "skeletons" | "buttonProgress", boolean>;
  showMap: boolean;
  preview: boolean;
}

export interface Article {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  publishOn?: string;
  /** Travel facts this article states, by id. */
  travelFacts?: string[];
  faqs?: Faq[];
  sources?: Array<{ title: string; url?: string; checkedOn: string }>;
}
export type ArticleCollection = "knowledge" | "blog" | "neighborhoodGuides";
interface Card { title: string; description: string }

export interface FloorPlan { id: string; slug: string; name: string; beds: number; baths: number; sqft: number; image?: string; accessibilityNote?: string }

export interface VerifiedContent extends Record<ArticleCollection, Article[]> {
  home: { heading: string; description: string };
  amenities: Card[];
  neighborhood: Card[];
  gallery: Array<{ src: string; alt: string; width: number; height: number; category: string }>;
  floorPlans: FloorPlan[];
  faqs: Faq[];
  legacyRedirects: Array<{ from: string; to: string }>;
  interimPrices?: { checkedOn: string; expiresOn: string; plans: Record<string, number> };
  [key: string]: unknown;
}
