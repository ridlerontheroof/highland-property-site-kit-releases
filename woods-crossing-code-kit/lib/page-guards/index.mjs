/** Checks on finished pages and addresses (KP-54, KP-55). */
import { JSDOM } from "jsdom";
import { isLeasingLink } from "../leasing/index.mjs";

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

/** Words and names that mean a page was not finished. Utility classes such as `placeholder:text-muted` are not names. */
const DRAFT_NAME = /^(?:placeholder|draft|todo|tbd|fixme|lorem|wip|dummy)(?:$|[-_])/i;
const DRAFT_TEXT = /\b(?:lorem ipsum|TBD|TODO|FIXME|TKTK|XXXX?|PLACEHOLDER|DRAFT)\b|\b[Ll]orem [Ii]psum\b/;
const DRAFT_COMMENT = /\b(?:TODO|FIXME|PLACEHOLDER|DRAFT)\b/;

/** Finished pages, text files and style sheets carry no leftover placeholder or draft class, style or marker. */
export function leftoverErrors({ pages = [], files = [], styles = [] }) {
  const errors = [];
  for (const { path, html } of pages) {
    const { window } = new JSDOM(html), { document } = window;
    for (const element of document.querySelectorAll("*")) {
      for (const name of element.classList) if (DRAFT_NAME.test(name) && !name.includes(":")) errors.push(`${path} uses the class "${name}"`);
      for (const { name } of element.attributes) if (/^data-(?:placeholder|draft|todo)/.test(name)) errors.push(`${path} carries the marker ${name}`);
    }
    for (const node of document.querySelectorAll("script, style")) node.remove();
    const comments = document.createNodeIterator(document, window.NodeFilter.SHOW_COMMENT);
    for (let node = comments.nextNode(); node; node = comments.nextNode()) if (DRAFT_COMMENT.test(node.data)) errors.push(`${path} has a draft comment: "${node.data.trim().slice(0, 40)}"`);
    const spoken = [document.title, document.body?.textContent, ...[...document.querySelectorAll("[content], [alt], [aria-label], [title]")].flatMap((node) => ["content", "alt", "aria-label", "title"].map((key) => node.getAttribute(key)))].join("\n");
    const hit = spoken.match(DRAFT_TEXT);
    if (hit) errors.push(`${path} shows the draft marker "${hit[0]}"`);
  }
  for (const [name, text] of files) {
    const hit = text.match(DRAFT_TEXT);
    if (hit) errors.push(`${name} shows the draft marker "${hit[0]}"`);
  }
  for (const [name, css] of styles) {
    // A selector of its own, not the escaped middle of a utility class.
    const hit = css.match(/(?<!\\)\.(?:placeholder|draft|todo|tbd|lorem|wip|dummy)(?:[-_][\w-]*)?(?=[\s,{:.>+~[)])/i);
    if (hit) errors.push(`${name} still styles "${hit[0]}"`);
  }
  return errors;
}

/** A click before the script runs, or a crawler, uses an AppFolio link as written in the page. */
export const leadSourceErrors = (pages) => pages.flatMap(({ path, html }) => [...new JSDOM(html).window.document.querySelectorAll("a[href]")]
  .map((link) => link.getAttribute("href"))
  .filter((href) => isLeasingLink(href) && !/^Website \([A-Za-z0-9_-]{1,70}\)$/.test(new URL(href).searchParams.get("source") ?? ""))
  .map((href) => `${path} has an AppFolio link without this site's lead source: ${href}`));
