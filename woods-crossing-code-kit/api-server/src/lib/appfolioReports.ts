/**
 * Strict, paginated reads of AppFolio Reports API reports.
 *
 * A malformed or partial answer is an error, never an empty report: treating
 * it as "no rows" would tell visitors that nothing is available.
 */

export type ReportRow = Record<string, unknown>;

interface ReportPage {
  results: ReportRow[];
  next_page_url?: string | null;
}

const MAX_EXTRA_PAGES = 10;

/**
 * Only follow page links on the same host over HTTPS. Every page request
 * carries the Basic auth header, so a surprising link must never be able to
 * send the credentials somewhere else.
 */
export function isSafeNextPageUrl(url: string, base: string): boolean {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "https:" && parsed.host === new URL(base).host;
  } catch {
    return false;
  }
}

async function postReport(url: string, auth: string, body: string, signal?: AbortSignal): Promise<ReportPage> {
  signal?.throwIfAborted();
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json", Accept: "application/json" },
    body,
    signal,
  });
  const contentType = res.headers.get("content-type") ?? "";
  if (!res.ok || !contentType.includes("application/json")) {
    void res.body?.cancel().catch(() => {});
    throw new Error(`AppFolio report request failed: status ${res.status}`);
  }
  const page = (await res.json().catch((error: unknown) => {
    if (error instanceof SyntaxError) throw new Error("Invalid AppFolio JSON payload");
    throw error;
  })) as ReportPage | null;
  signal?.throwIfAborted();
  if (!page || !Array.isArray(page.results) || page.results.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
    throw new Error("Invalid AppFolio results payload");
  }
  const next = page.next_page_url;
  if (next != null && (typeof next !== "string" || !next.trim())) {
    throw new Error("Invalid AppFolio pagination payload");
  }
  return page;
}

/** Read every page of a report. Throws when a page is malformed or pages remain. */
export async function reportRows(url: string, auth: string, body: string, signal?: AbortSignal): Promise<ReportRow[]> {
  let page = await postReport(url, auth, body, signal);
  const rows = [...page.results];
  for (let i = 0; page.next_page_url && i < MAX_EXTRA_PAGES; i++) {
    if (!isSafeNextPageUrl(page.next_page_url, url)) {
      throw new Error("Unexpected AppFolio next_page_url host; refusing to follow it");
    }
    page = await postReport(new URL(page.next_page_url, url).toString(), auth, "{}", signal);
    rows.push(...page.results);
  }
  if (page.next_page_url) throw new Error("Incomplete AppFolio pagination payload");
  return rows;
}
