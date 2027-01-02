export const REVIEWS_CACHE_CONTROL: string;
export function reviewsConfigResponse(reviews: { enabled: boolean; ratingAtOnboarding?: number } | undefined, browserKey: string | undefined): { enabled: boolean; mapsKey: string | null };
