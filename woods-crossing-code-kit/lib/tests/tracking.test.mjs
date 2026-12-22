import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { buildSiteFacts } from "../site-facts.mjs";
import { createTrackingRuntime, trackingScript, trackingSettings } from "../tracking/index.mjs";
import { fixture, TODAY } from "./fixtures.mjs";

const ORIGIN = fixture().config.identity.canonicalOrigin;

/** A page at `path` with the tracking runtime started. */
function open(path = "/", { html = "", change = () => {}, origin = ORIGIN } = {}) {
  const { config, content } = fixture();
  change(config);
  const { window } = new JSDOM(`<html><head><title>Page</title></head><body>${html}</body></html>`, { url: origin + path });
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

test("the inline script cannot be broken out of", () => {
  const { config } = fixture();
  config.appfolio.leadSourceDefault = "</script><script>alert(1)";
  assert.equal(trackingScript(trackingSettings({ config, routes: [] })).match(/<\/script>/g).length, 1);
});
