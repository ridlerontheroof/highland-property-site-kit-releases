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

export interface SiteFacts {
  routes: Array<{ path: string; label: string; kind: string }>;
  pets: PetPolicy | null;
  fees: FeeSchedule | null;
  /** Required monthly charges on top of rent, keyed by bedroom count. */
  rentDisclosures: Record<string, string | null>;
}

interface Article { slug: string; title: string; excerpt: string; content: string }
interface Card { title: string; description: string }

export interface VerifiedContent {
  home: { heading: string; description: string };
  amenities: Card[];
  neighborhood: Card[];
  gallery: Array<{ src: string; alt: string; width: number; height: number; category: string }>;
  floorPlans: Array<{ id: string; slug: string; name: string; beds: number; baths: number; sqft: number; image?: string }>;
  faqs: Faq[];
  knowledge: Article[];
  blog: Article[];
  neighborhoodGuides: Article[];
  legacyRedirects: Array<{ from: string; to: string }>;
  [key: string]: unknown;
}
