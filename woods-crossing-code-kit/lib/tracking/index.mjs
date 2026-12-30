/**
 * Visitor measurement (KP-31 contract v1.9, KP-46).
 *
 * One Google Tag Manager container loads every tag. The site never calls
 * gtag.js itself. The runtime below is inlined into each page so the visit
 * source is known before anything else runs. It sends events only on the
 * property's own address, and only after the privacy wording is approved. The
 * visit source is not measurement: it is kept and passed on in every case.
 */
/** The same two names on every site, so one check works everywhere. */
export const STORAGE_KEYS = Object.freeze({ source: "attr_visit_source", utms: "attr_utm_params" });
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
  const write = (key, value) => { try { if (read(key) !== value) browser.sessionStorage.setItem(key, value); } catch { /* kept in memory for this page */ } };
  const cleanUtms = (value) => Object.fromEntries(UTMS.filter((key) => typeof value?.[key] === "string" && value[key]).map((key) => [key, value[key].slice(0, 100)]));
  const canonicalHost = new URL(settings.origin).host;
  let source = null, utms = {}, started = false, committed = null, current = null, previous = null;
  /** A value saved by an earlier kit release, used only when the new name holds nothing. */
  const saved = (name) => read(settings.keys[name]) ?? (settings.legacyKeys ? read(settings.legacyKeys[name]) : null);

  function capture() {
    if (source !== null) return;
    const params = new URL(browser.location.href).searchParams, explicit = params.get("source") || "";
    let value = /^[A-Za-z0-9_-]{1,70}$/.test(explicit) ? explicit : token(explicit);
    if (!value && params.get("utm_source")) {
      const raw = params.get("utm_source").toLowerCase(), campaign = token(params.get("utm_campaign") || "");
      value = ["google", "googleads", "google_ads", "google-ads", "adwords"].includes(raw) ? "GoogleAds" : token(raw);
      if (value && campaign) value += `-${campaign}`;
    }
    if (!value && CLICK_IDS.some((key) => params.get(key)?.trim())) value = "GoogleAds";
    if (!value && params.get("zgRef")?.toLowerCase() === "zillow") value = "Zillow";
    source = label(saved("source")) ?? (value ? `Website (${value.slice(0, 70)})` : settings.defaultSource);
    write(settings.keys.source, source);
    const campaign = saved("utms");
    if (campaign === null) utms = cleanUtms(Object.fromEntries(params));
    else { try { utms = cleanUtms(JSON.parse(campaign)); } catch { utms = {}; } }
    write(settings.keys.utms, JSON.stringify(utms));
  }

  const allowed = () => settings.approved && browser.location.host === canonicalHost;
  /** The number in an apartment's address, as written there. An apartment page is measured without it. */
  const apartment = (pathname) => (settings.unitsPath && pathname.startsWith(`${settings.unitsPath}/`) ? pathname.slice(settings.unitsPath.length + 1).match(/^[^/]+$/)?.[0] ?? null : null);
  function publicPath(pathname) {
    const bare = pathname.replace(/\/+$/, "") || "/";
    return settings.paths.includes(bare) ? bare : apartment(bare) ? `${settings.unitsPath}/apartment` : "/not-found";
  }

  function pageTitle() {
    let number = apartment(browser.location.pathname.replace(/\/+$/, ""));
    if (!number) return browser.document.title;
    try { number = decodeURIComponent(number); } catch { /* used as written */ }
    return browser.document.title.replace(`Apartment ${number}`, "Apartment");
  }

  /** The page of this site that a full page load came from. */
  function pageBefore() {
    try { const from = new URL(browser.document.referrer); return from.host === browser.location.host ? publicPath(from.pathname) : null; } catch { return null; }
  }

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

  /**
   * Links off this site carry the visit source and no ad click ID. The resident
   * portal (/connect) is left alone, and so is a `source` that another site uses itself.
   */
  function rewrite(raw) {
    const url = external(raw), appfolio = url && /(?:^|\.)appfolio\.com$/i.test(url.hostname);
    if (!url || (appfolio && /^\/connect(?:\/|$)/i.test(url.pathname))) return raw;
    capture();
    for (const key of CLICK_IDS) url.searchParams.delete(key);
    if (appfolio || !url.searchParams.has("source")) url.searchParams.set("source", source);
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
      previous = pageBefore();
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
      if (current !== null) previous = current;
      current = publicPath(path);
      push("page_view", { page_location: pageLocation(), page_title: pageTitle() });
    },
    // No name, address, phone number or message is ever part of an event.
    lead(formType) { push("generate_lead", { form_type: choose(formType, TYPES) }); },
    formError(formType, stage) { push("form_error", { form_type: choose(formType, TYPES), error_stage: choose(stage, STAGES) }); },
    rewrite,
  };
}

/** "+18015550100", from any way of writing a US number. */
function e164(phone) {
  const digits = String(phone).replace(/\D/g, "");
  return `+${digits.length === 10 && !String(phone).trim().startsWith("+") ? "1" : ""}${digits}`;
}

export function trackingSettings({ config, routes }) {
  const { analytics } = config, old = analytics.utmStorageKey;
  return {
    origin: config.identity.canonicalOrigin,
    gtmId: analytics.gtmContainerId ?? null,
    approved: analytics.privacyWordingApproved === true && GTM_ID.test(analytics.gtmContainerId ?? "") && config.siteMode !== "preview",
    defaultSource: config.appfolio.leadSourceDefault,
    keys: STORAGE_KEYS,
    legacyKeys: old ? { source: `${old.replace(/_utm(?:_params)?$/, "")}-visit-source`, utms: old } : null,
    phone: e164(config.nap.phone),
    paths: routes.map((route) => route.path),
    unitsPath: routes.find((route) => route.key === "availableUnits")?.path ?? null,
  };
}

export const trackingScript = (settings) => `<script>window.siteTracking=(${createTrackingRuntime})(${JSON.stringify(settings).replace(/</g, "\\u003c")},window);window.siteTracking.init();</script>`;

/** Google's fallback for a browser without scripts. It goes right after <body>. */
export const noscriptTag = ({ approved, gtmId }) => (approved ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${gtmId}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>` : "");
