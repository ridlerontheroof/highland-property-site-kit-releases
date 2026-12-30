import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { buildSiteFacts } from "../site-facts.mjs";
import { withLeadSource } from "../leasing/index.mjs";
import { leadSourceErrors } from "../page-guards/index.mjs";
import { createTrackingRuntime, noscriptTag, trackingScript, trackingSettings } from "../tracking/index.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

const ORIGIN = fixture().config.identity.canonicalOrigin;

/** A page at `path` with the tracking runtime started. */
function open(path = "/", { html = "", change = () => {}, origin = ORIGIN, referrer, saved = {}, prepare = () => {} } = {}) {
  const { config, content } = fixture();
  change(config);
  const { window } = new JSDOM(`<html><head><title>Page</title></head><body>${html}</body></html>`, { url: origin + path, referrer });
  for (const [key, value] of Object.entries(saved)) window.sessionStorage.setItem(key, value);
  prepare(window);
  const settings = trackingSettings({ config, routes: buildSiteFacts({ config, content, today: TODAY }).routes });
  const tracking = createTrackingRuntime(settings, window);
  tracking.init();
  window.document.addEventListener("click", (event) => event.preventDefault());
  const events = () => window.dataLayer.filter(({ event }) => event !== "gtm.js");
  const click = (selector) => { window.document.querySelector(selector).dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true })); return events().at(-1); };
  return { window, tracking, events, click };
}

test("page views keep only the page, ad click IDs and utm tags", () => {
  const { tracking, events } = open("/contact-us?utm_source=news&gclid=abc&email=ada@example.invalid&name=Ada");
  tracking.pageView("/contact-us");
  tracking.pageView("/contact-us");
  assert.equal(events().length, 1);
  assert.equal(events()[0].page_location, `${ORIGIN}/contact-us?gclid=abc&utm_source=news`);
  assert.doesNotMatch(JSON.stringify(events()), /ada/i);
  assert.ok(!("page_referrer" in events()[0]));
});

test("an address that is not a page is reported as not found", () => {
  const { tracking, events } = open("/reset/ada@example.invalid");
  tracking.pageView("/reset/ada@example.invalid");
  assert.equal(events()[0].page_path, "/not-found");
});

test("long values are cut to the limits of the reporting tool", () => {
  const { window, tracking, events } = open(`/?utm_source=x&gclid=${"a".repeat(2000)}`);
  window.document.title = "t".repeat(500);
  tracking.pageView("/");
  assert.equal(events()[0].page_location.length, 1000);
  assert.equal(events()[0].page_title.length, 300);
});

test("nothing is sent before the privacy wording is approved, on a preview, or on another address", () => {
  for (const options of [
    { change: (config) => { config.analytics.privacyWordingApproved = false; } },
    { change: (config) => { config.siteMode = "preview"; } },
    { origin: "https://preview.example.invalid" },
  ]) {
    const { window, tracking } = open("/", options);
    tracking.pageView("/");
    tracking.lead("tour");
    assert.deepEqual([...window.dataLayer], []);
    assert.equal(window.document.querySelector("script[src]"), null);
  }
});

test("the visit source is remembered and named the way AppFolio expects", () => {
  for (const [query, source] of [["", "Website (ExampleProperty)"], ["?utm_source=google&utm_campaign=spring sale", "Website (GoogleAds-SpringSale)"], ["?gclid=1", "Website (GoogleAds)"], ["?zgRef=zillow", "Website (Zillow)"], ["?source=Banner_1", "Website (Banner_1)"], ["?source=<script>", "Website (Script)"]]) {
    assert.equal(open(`/${query}`).tracking.visitSource(), source);
  }
});

test("leasing links carry the visit source and the resident portal link never does", () => {
  const { window, click } = open("/?gclid=1", { html: `<header><nav><a id="portal" data-cta-location="navbar" href="https://example-database.appfolio.com/connect/users/sign_in">Resident Portal</a></nav></header><a id="apply" href="https://example-database.appfolio.com/listings/rental_applications/new">Apply</a><a id="own" href="/fees">Fees</a><a id="call" href="tel:+18015550100">Call</a>` });
  const portal = click("#portal");
  assert.equal(portal.event, "outbound_click");
  assert.equal(portal.cta_location, "navbar");
  assert.equal(window.document.querySelector("#portal").href, "https://example-database.appfolio.com/connect/users/sign_in");
  assert.equal(click("#apply").link_type, "apply");
  assert.match(window.document.querySelector("#apply").href, /source=Website\+%28GoogleAds%29/);
  const before = click("#call");
  assert.equal(before.event, "phone_click");
  assert.equal(click("#own"), before);
});

const APPLY = "https://example-database.appfolio.com/listings/rental_applications/new";
const legacy = (config) => { config.analytics.utmStorageKey = "example_property_utm"; };

test("the visit source and campaign use the two storage names every site shares", () => {
  const { window } = open("/?source=GoogleAds_Test_20301231&utm_source=news&email=ada@example.invalid");
  assert.deepEqual({ ...window.sessionStorage }, { attr_visit_source: "Website (GoogleAds_Test_20301231)", attr_utm_params: '{"utm_source":"news"}' });
});

test("a visit under way during an upgrade keeps its source, and the old names are not written", () => {
  const saved = { "example_property-visit-source": "Website (Banner)", example_property_utm: '{"utm_source":"banner"}' };
  const { window, tracking, events } = open("/?source=Later", { change: legacy, saved });
  tracking.pageView("/");
  assert.equal(window.sessionStorage.getItem("attr_visit_source"), "Website (Banner)");
  assert.equal(events()[0].utm_source, "banner");
  const fresh = open("/", { change: legacy });
  assert.deepEqual(Object.keys({ ...fresh.window.sessionStorage }).sort(), ["attr_utm_params", "attr_visit_source"]);
  const both = open("/", { change: legacy, saved: { ...saved, attr_visit_source: "Website (New)" } });
  assert.equal(both.tracking.visitSource(), "Website (New)");
});

test("the first source of a visit stays for the whole visit", () => {
  const { tracking } = open("/fees?source=Second&gclid=1", { saved: { attr_visit_source: "Website (First)", attr_utm_params: "{}" } });
  assert.equal(tracking.visitSource(), "Website (First)");
});

test("the visit source does not depend on consent, Global Privacy Control or working storage", () => {
  const html = `<a id="apply" href="${APPLY}">Apply</a>`;
  const noStorage = (window) => Object.defineProperty(window, "sessionStorage", { get() { throw new Error("denied"); } });
  for (const options of [
    { prepare: (window) => Object.defineProperty(window.navigator, "globalPrivacyControl", { value: true }) },
    { change: (config) => { config.analytics.privacyWordingApproved = false; } },
    { change: (config) => { config.siteMode = "preview"; } },
    { prepare: noStorage },
  ]) {
    for (const [query, label] of [["?source=GoogleAds_Test_20301231", "Website (GoogleAds_Test_20301231)"], ["", "Website (ExampleProperty)"]]) {
      const { window, tracking, click } = open(`/${query}`, { html, ...options });
      assert.equal(tracking.visitSource(), label);
      click("#apply");
      assert.equal(new URL(window.document.querySelector("#apply").href).searchParams.get("source"), label);
    }
  }
});

test("a campaign with no usable name does not make a broken source", () => {
  assert.equal(open("/?utm_source=!!!&utm_campaign=spring").tracking.visitSource(), "Website (ExampleProperty)");
  assert.equal(open("/?utm_source=!!!&gclid=1").tracking.visitSource(), "Website (GoogleAds)");
  assert.equal(open(`/?utm_source=news&utm_campaign=${"a".repeat(100)}`).tracking.visitSource().length, 80);
});

test("every link off the site carries the source and no ad click ID", () => {
  const { window, click } = open("/?source=Banner", { html: `
    <a id="social" href="https://www.instagram.com/example?gclid=1&igsh=2">Instagram</a>
    <a id="other" href="https://example.invalid/page#part">Other</a>
    <a id="own-source" href="https://example.invalid/search?source=maps&gbraid=3">Uses source itself</a>
    <a id="same" href="https://example-property.invalid/fees">Same site</a>` });
  const social = click("#social");
  assert.equal(social.link_type, "social");
  assert.equal(social.link_url, "https://www.instagram.com/example");
  assert.equal(window.document.querySelector("#social").href, "https://www.instagram.com/example?igsh=2&source=Website+%28Banner%29");
  assert.equal(click("#other").link_type, "other");
  assert.equal(window.document.querySelector("#other").href, "https://example.invalid/page?source=Website+%28Banner%29#part");
  const last = click("#own-source");
  assert.equal(window.document.querySelector("#own-source").href, "https://example.invalid/search?source=maps");
  assert.equal(click("#same"), last, "the other spelling of this site is not another site");
});

test("the page before is left out on a first view and known after a full page load", () => {
  for (const referrer of [undefined, "https://www.google.com/"]) {
    const { tracking, events } = open("/fees", { referrer });
    tracking.pageView("/fees");
    assert.ok(!("referring_page" in events()[0]));
    tracking.pageView("/fees");
    assert.equal(events().length, 1);
  }
  const { tracking, events } = open("/fees", { referrer: `${ORIGIN}/contact-us?email=ada@example.invalid` });
  tracking.pageView("/fees");
  assert.equal(events()[0].referring_page, "/contact-us");
});

test("an apartment page is measured without its number", () => {
  const { window, tracking, events } = open("/available-units/12-B");
  window.document.title = "Apartment 12-B | Example Property";
  tracking.pageView("/available-units/12-B");
  assert.equal(events()[0].page_path, "/available-units/apartment");
  assert.equal(events()[0].page_location, `${ORIGIN}/available-units/apartment`);
  assert.equal(events()[0].page_title, "Apartment | Example Property");
  assert.doesNotMatch(JSON.stringify(events()), /12-B/);
});

test("every event has the agreed fields and the published phone number", () => {
  const { tracking, click, events } = open("/?utm_source=news", { change: (config) => { config.nap.phone = "(801) 555-0100"; }, html: `<header><a id="top" href="tel:+18015550100">Call</a></header><footer><a id="bottom" href="tel:+18015550100">Call</a></footer>` });
  const shared = { page_path: "/", utm_source: "news", transport_type: "beacon" };
  tracking.pageView("/");
  assert.deepEqual(events().at(-1), { event: "page_view", page_location: `${ORIGIN}/?utm_source=news`, page_title: "Page", ...shared });
  assert.deepEqual(click("#top"), { event: "phone_click", phone_number: "+18015550100", cta_location: "navbar", ...shared });
  assert.equal(click("#bottom").cta_location, "footer");
  tracking.lead("tour");
  assert.deepEqual(events().at(-1), { event: "generate_lead", form_type: "tour", ...shared });
  tracking.formError("apply", "network");
  assert.deepEqual(events().at(-1), { event: "form_error", form_type: "apply", error_stage: "network", ...shared });
  tracking.lead("something else");
  assert.equal(events().at(-1).form_type, "unknown");
});

test("the container's fallback for browsers without scripts is there only when measuring is allowed", () => {
  const { config } = fixture();
  assert.match(noscriptTag(trackingSettings({ config, routes: [] })), /^<noscript><iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html\?id=GTM-FXTRKT7"/);
  config.analytics.privacyWordingApproved = false;
  assert.equal(noscriptTag(trackingSettings({ config, routes: [] })), "");
});

test("a page's own AppFolio links must name this site before any script runs", () => {
  const page = (href) => [{ path: "/a", html: `<a href="${href.replaceAll("&", "&amp;")}">Apply</a>` }];
  assert.deepEqual(leadSourceErrors(page(withLeadSource(APPLY, "Website (ExampleProperty)"))), []);
  assert.deepEqual(leadSourceErrors(page("https://example-database.appfolio.com/connect/users/sign_in")), []);
  assert.deepEqual(leadSourceErrors(page("https://example.invalid/apply")), []);
  for (const href of [APPLY, `${APPLY}?source=Website`]) assert.match(leadSourceErrors(page(href))[0], /^\/a has an AppFolio link without/);
});

test("the written AppFolio links carry the site's own name", () => {
  const name = "Website (ExampleProperty)";
  assert.equal(withLeadSource(`${APPLY}?a=1&source=Website`, name), `${APPLY}?a=1&source=Website+%28ExampleProperty%29`);
  for (const href of ["https://example-database.appfolio.com/connect/users/sign_in", "https://example.invalid/", "/contact-us"]) assert.equal(withLeadSource(href, name), href);
});

test("the inline script cannot be broken out of", () => {
  const { config } = fixture();
  config.appfolio.leadSourceDefault = "</script><script>alert(1)";
  assert.equal(trackingScript(trackingSettings({ config, routes: [] })).match(/<\/script>/g).length, 1);
});
