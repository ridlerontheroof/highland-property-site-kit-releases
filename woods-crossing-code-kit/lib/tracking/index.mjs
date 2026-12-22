/**
 * Visitor measurement (KP-31 contract v1.9, KP-46).
 *
 * One Google Tag Manager container loads every tag. The site never calls
 * gtag.js itself. The runtime below is inlined into each page so the visit
 * source is known before anything else runs. It sends events only on the
 * property's own address, and only after the privacy wording is approved.
 */
export const GTM_ID = /^GTM-[A-Z0-9]{6,10}$/;
export const GA4_ID = /^G-[A-Z0-9]{8,12}$/;
const PLACEHOLDER = /EXAMPLE|X{4,}|0{5,}|12345|PLACEHOLDER|TODO/i;

export function trackingIdErrors({ analytics, slug, registry }) {
  const errors = [];
  for (const [field, value, pattern, sample] of [["gtmContainerId", analytics.gtmContainerId, GTM_ID, "GTM-ABC1234"], ["ga4MeasurementId", analytics.ga4MeasurementId, GA4_ID, "G-ABC1234567"]]) {
    if (!pattern.test(value ?? "")) errors.push(`analytics.${field} is missing or is not in the form ${sample}`);
    else if (PLACEHOLDER.test(value)) errors.push(`analytics.${field} "${value}" is a placeholder`);
    else {
      const owner = registry?.properties?.find((entry) => entry[field] === value && entry.propertySlug !== slug);
      if (owner) errors.push(`analytics.${field} ${value} already belongs to ${owner.propertySlug}`);
    }
  }
  return errors;
}

/** Tags belong in the container. A direct call would count every visit twice. */
export const directTagErrors = (files) => files
  .filter(([, text]) => /googletagmanager\.com\/gtag\/js|\bgtag\(\s*["']config["']/.test(text))
  .map(([name]) => `${name} loads gtag.js directly; add the tag in Google Tag Manager instead`);

/** Self-contained: it is turned into text and runs as an inline script. */
export function createTrackingRuntime(settings, browser) {
  const UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
  const CLICK_IDS = ["gclid", "gbraid", "wbraid"];
  const TYPES = ["contact", "tour", "apply", "unknown"];
  const LINKS = ["apply", "availability", "tour", "social", "other", "unknown"];
  const LOCATIONS = ["navbar", "footer", "hero", "unit_list", "unit_detail", "availability", "tour", "scheduler", "social", "site", "unknown"];
  const STAGES = ["validation", "network", "server", "unknown"];
  const choose = (value, allowedValues) => (allowedValues.includes(value) ? value : "unknown");
  const token = (value) => String(value).split(/[^A-Za-z0-9]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join("").slice(0, 70);
  const label = (value) => (typeof value === "string" && /^Website \([A-Za-z0-9_-]{1,70}\)$/.test(value) ? value : null);
  const read = (key) => { try { return browser.sessionStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { browser.sessionStorage.setItem(key, value); } catch { /* kept in memory for this page */ } };
  const cleanUtms = (value) => Object.fromEntries(UTMS.filter((key) => typeof value?.[key] === "string" && value[key]).map((key) => [key, value[key].slice(0, 100)]));
  const canonicalHost = new URL(settings.origin).host;
  let source = null, utms = {}, started = false, committed = null, current = null, previous = null;

  function capture() {
    if (source !== null) return;
    const params = new URL(browser.location.href).searchParams, explicit = params.get("source") || "";
    let value = /^[A-Za-z0-9_-]{1,70}$/.test(explicit) ? explicit : token(explicit);
    if (!value && params.get("utm_source")) {
      const raw = params.get("utm_source").toLowerCase(), campaign = token(params.get("utm_campaign") || "");
      value = ["google", "googleads", "google_ads", "google-ads", "adwords"].includes(raw) ? "GoogleAds" : token(raw);
      if (campaign) value += `-${campaign}`;
    }
    if (!value && CLICK_IDS.some((key) => params.get(key)?.trim())) value = "GoogleAds";
    if (!value && params.get("zgRef")?.toLowerCase() === "zillow") value = "Zillow";
    const stored = label(read(settings.sourceKey));
    source = stored ?? (value ? `Website (${value.slice(0, 70)})` : settings.defaultSource);
    if (stored !== source) write(settings.sourceKey, source);
    const saved = read(settings.utmKey);
    if (saved === null) { utms = cleanUtms(Object.fromEntries(params)); write(settings.utmKey, JSON.stringify(utms)); }
    else { try { utms = cleanUtms(JSON.parse(saved)); } catch { utms = {}; } }
  }

  const allowed = () => settings.approved && browser.location.host === canonicalHost;
  const publicPath = (pathname) => { const bare = pathname.replace(/\/+$/, "") || "/"; return settings.paths.includes(bare) ? bare : "/not-found"; };

  /** Only approved paths, ad click IDs and utm tags leave the page. Anything else in the address stays private. */
  function pageLocation() {
    const url = new URL(browser.location.href), kept = new URLSearchParams();
    for (const key of [...CLICK_IDS, ...UTMS]) if (url.searchParams.get(key)) kept.set(key, url.searchParams.get(key));
    const query = kept.toString();
    return `https://${canonicalHost}${publicPath(url.pathname)}${query ? `?${query}` : ""}`;
  }

  function push(event, fields) {
    capture();
    if (!allowed()) return;
    const values = { event, page_path: publicPath(browser.location.pathname), ...(previous ? { referring_page: previous } : {}), ...utms, ...fields, transport_type: "beacon" };
    for (const key of Object.keys(values)) values[key] = String(values[key]).slice(0, key === "page_location" ? 1000 : key === "page_title" ? 300 : 100);
    (browser.dataLayer ||= []).push(values);
  }

  function external(raw) {
    try {
      const url = new URL(raw, browser.location.href), site = (host) => host.replace(/^www\./, "").replace(/\.$/, "");
      return ["http:", "https:"].includes(url.protocol) && ![site(browser.location.hostname), site(new URL(settings.origin).hostname)].includes(site(url.hostname)) ? url : null;
    } catch { return null; }
  }

  /** AppFolio leasing links carry the visit source. The resident portal (/connect) never does. */
  function rewrite(raw) {
    const url = external(raw);
    if (!url || !/(?:^|\.)appfolio\.com$/i.test(url.hostname) || /^\/connect(?:\/|$)/i.test(url.pathname)) return raw;
    capture();
    for (const key of CLICK_IDS) url.searchParams.delete(key);
    url.searchParams.set("source", source);
    return url.href;
  }

  const handled = new WeakSet();
  const anchor = (event) => { const link = event.target?.closest?.("a[href]"); return link && !link.hasAttribute("download") ? link : null; };

  function onContextMenu(event) {
    const link = anchor(event);
    if (link && external(link.href)) link.href = rewrite(link.href);
  }

  function onClick(event) {
    if (event.defaultPrevented || handled.has(event) || (event.type === "click" && event.button !== 0) || (event.type === "auxclick" && event.button !== 1)) return;
    const link = anchor(event);
    if (!link) return;
    handled.add(event);
    const cta = choose(link.closest("[data-cta-location]")?.getAttribute("data-cta-location") || (link.closest("footer") ? "footer" : link.closest("header, nav") ? "navbar" : "site"), LOCATIONS);
    if (/^tel:/i.test(link.href)) return push("phone_click", { phone_number: settings.phone, cta_location: cta });
    const url = external(link.href);
    if (!url) return;
    link.href = rewrite(link.href);
    const kind = link.getAttribute("data-link-type") || (/(?:^|\.)(?:facebook|instagram|linkedin|youtube|tiktok|twitter|x)\.com$/i.test(url.hostname) ? "social"
      : /apply|rental_applications/i.test(url.pathname) ? "apply" : /tour|showing/i.test(url.pathname) ? "tour" : /listings/i.test(url.pathname) ? "availability" : "other");
    push("outbound_click", { link_type: choose(kind, LINKS), link_url: url.origin + url.pathname, cta_location: cta });
  }

  return {
    init() {
      if (started) return;
      started = true;
      browser.dataLayer ||= [];
      capture();
      browser.document.addEventListener("click", onClick, true);
      browser.document.addEventListener("auxclick", onClick, true);
      browser.document.addEventListener("contextmenu", onContextMenu, true);
      if (!allowed()) return;
      browser.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = browser.document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${settings.gtmId}`;
      browser.document.head.appendChild(script);
    },
    visitSource() { capture(); return source; },
    pageView(path) {
      if (committed === browser.location.href) return;
      committed = browser.location.href;
      previous = current;
      current = publicPath(path);
      push("page_view", { page_location: pageLocation(), page_title: browser.document.title });
    },
    // No name, address, phone number or message is ever part of an event.
    lead(formType) { push("generate_lead", { form_type: choose(formType, TYPES) }); },
    formError(formType, stage) { push("form_error", { form_type: choose(formType, TYPES), error_stage: choose(stage, STAGES) }); },
    rewrite,
  };
}

export function trackingSettings({ config, routes }) {
  const { analytics } = config;
  return {
    origin: config.identity.canonicalOrigin,
    gtmId: analytics.gtmContainerId ?? null,
    approved: analytics.privacyWordingApproved === true && GTM_ID.test(analytics.gtmContainerId ?? "") && config.siteMode !== "preview",
    defaultSource: config.appfolio.leadSourceDefault,
    utmKey: analytics.utmStorageKey,
    sourceKey: `${analytics.utmStorageKey.replace(/_utm(?:_params)?$/, "")}-visit-source`,
    phone: config.nap.phone,
    paths: routes.map((route) => route.path),
  };
}

export const trackingScript = (settings) => `<script>window.siteTracking=(${createTrackingRuntime})(${JSON.stringify(settings).replace(/</g, "\\u003c")},window);window.siteTracking.init();</script>`;
