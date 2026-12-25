/** How old a list of apartments may be and still be shown. The site and the online health check share it. */
export const LIST_MAX_AGE_MS = 4 * 60 * 60 * 1000;

export const listTooOld = (updatedAt, now = Date.now()) => !(now - Date.parse(updatedAt) < LIST_MAX_AGE_MS);
