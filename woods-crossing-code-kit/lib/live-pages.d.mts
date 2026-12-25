export const LIVE_DATA_ID: string;
export function apartmentFromPath(urlPath: string, unitsPath: string): string | null;
export function apartmentPath(unitsPath: string, name: string): string;
export function apartmentAnswer(state: { state: string; anyOpen?: boolean } | null | undefined, paths: { unitsPath: string; floorPlansPath: string }): { status: 200 | 302 | 404 | 503; location?: string };
