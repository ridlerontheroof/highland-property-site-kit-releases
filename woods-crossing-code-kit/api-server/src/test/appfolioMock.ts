import { mock } from "node:test";

export const REPORTS = "https://fixture.appfolio.com/api/v2/reports";
export const listingUid = (n: number) => `aaaaaaaa-0000-0000-0000-00000000000${n}`;
export const listingUrl = (n: number) => `https://fixture.appfolio.com/listings/detail/${listingUid(n)}`;

export const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" }, ...init });
export const html = (body: string) => new Response(body, { headers: { "content-type": "text/html" } });
export const down = () => new Response("down", { status: 503 });

export const vacancy = (unit: string, extra: object = {}) => ({
  property_name: "Fixture Property", unit_name: unit, unit_status: "Vacant-Unrented",
  bed_and_bath: "1/1.00", sqft: 700, advertised_rent: "1,900.00", available_on: "2030-01-15", ...extra,
});
export const directory = (unit: string, extra: object = {}) => ({
  property_name: "Fixture Property", unit_name: unit, posted_to_website: "Yes",
  // The Unit Directory and the public listing share one UID.
  rentable_uid: ({ 101: listingUid(1), 102: listingUid(2) } as Record<string, string>)[unit] ?? `UID-${unit}`, ...extra,
});
const listingAddress = (unit: string) => `1 Example St, Apt. ${unit} Example City`;
export const listingsPage = (...units: string[]) => units.map((unit, i) =>
  `<a href="${new URL(listingUrl(i + 1)).pathname}"><img data-original="https://images.cdn.appfolio.com/fixture/images/cover-${i + 1}/medium.jpg"></a> ${listingAddress(unit)}`).join("\n");
export const detailPage = `<h2 class="listing-detail__title">Bright one bedroom</h2>
  <img src="https://images.cdn.appfolio.com/fixture/images/abc123/large.jpg">`;

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;
export interface Upstream { vacancy: Handler; directory: Handler; listings: Handler; detail: Handler }

/** Answers like a healthy AppFolio with two posted homes. Override one surface to break it. */
export function mockAppFolio(overrides: Partial<Upstream> = {}) {
  const upstream: Upstream = {
    vacancy: () => json({ results: [vacancy("102"), vacancy("101")] }),
    directory: () => json({ results: [directory("101"), directory("102")] }),
    listings: () => html(listingsPage("101", "102")),
    detail: () => html(detailPage),
    ...overrides,
  };
  const calls: string[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("unit_vacancy")) return upstream.vacancy(url, init);
    if (url.includes("unit_directory")) return upstream.directory(url, init);
    if (url.includes("/listings/detail/")) return upstream.detail(url, init);
    if (url.includes("/listings?")) return upstream.listings(url, init);
    throw new Error(`unexpected request to ${url}`);
  });
  return { calls, upstream };
}
