export const REVIEWS_CACHE_CONTROL: string;
export function reviewsConfigResponse(reviews: { enabled: boolean } | undefined, browserKey: string | undefined): { enabled: boolean; mapsKey: string | null };
