/** Checks on finished pages and addresses (KP-54, KP-55). */
import { JSDOM } from "jsdom";

const plain = (text) => String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();

/** Every page names the site, offers a share image and carries structured data. */
export function pageMetadataErrors(pages) {
  return pages.flatMap(({ path, html }) => {
    const { document } = new JSDOM(html).window;
    const has = (selector) => Boolean(document.querySelector(selector)?.getAttribute("content")?.trim());
    return [
      !has('meta[property="og:site_name"]') && `${path} has no site name`,
      !has('meta[property="og:image"]') && `${path} has no share image`,
      !document.querySelector('script[type="application/ld+json"]') && `${path} has no structured data`,
    ].filter(Boolean);
  });
}

/** Text a sighted visitor reads on a control: without hidden decoration and screen-reader-only text. */
function visibleText(element) {
  const copy = element.cloneNode(true);
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"], .sr-only, svg')) hidden.remove();
  return plain(copy.textContent);
}

/** Someone who says what they see must reach the control: its aria-label has to contain the visible text. */
export function accessibleNameErrors(pages) {
  return pages.flatMap(({ path, html }) => {
    const { document } = new JSDOM(html).window;
    return [...document.querySelectorAll("a[aria-label], button[aria-label], summary[aria-label], [role=button][aria-label]")].flatMap((control) => {
      const seen = visibleText(control), name = plain(control.getAttribute("aria-label"));
      return seen && !name.includes(seen) ? [`${path}: the control labelled "${control.getAttribute("aria-label")}" shows "${seen}"`] : [];
    });
  });
}

/** A price, a year or a current offer in an address goes stale, and the address cannot change with it. */
const CHANGEABLE = /(?:^|[-/])(?:20\d\d|\d+-?(?:off|free)|from-\d{3,}|under-\d{3,}|special|specials|available-now|now-leasing|sold-out)(?=$|[-/])|\$/i;

export const changeableAddressErrors = (paths) => paths.filter((path) => CHANGEABLE.test(path)).map((path) => `the address ${path} states a fact that will change (a year, price or offer)`);
