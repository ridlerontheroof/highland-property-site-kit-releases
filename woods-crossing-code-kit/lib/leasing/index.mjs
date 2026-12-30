/**
 * Where an Apply button goes (KP-41): the apartment's own listing, then the
 * property's online application, then the waitlist form. An apply link never
 * disappears because the live list is empty or cannot be read.
 */
export function resolveApply({ unitUrl, applyUrl, contactPath }) {
  if (unitUrl) return { kind: "unit", href: unitUrl, label: "Apply Now", external: true };
  if (applyUrl) return { kind: "property", href: applyUrl, label: "Apply Online", external: true };
  return { kind: "waitlist", href: contactPath, label: "Join the Waitlist", external: false };
}

const isHttps = (value) => { try { return new URL(value).protocol === "https:"; } catch { return false; } };

export function leasingErrors(leasing) {
  const errors = [], notice = leasing?.preFeeScreeningNotice;
  if (leasing?.applyUrl !== undefined && !isHttps(leasing.applyUrl)) errors.push("leasing.applyUrl must be a full https address");
  if (notice?.enabled) {
    if (!notice.body?.trim()) errors.push("leasing.preFeeScreeningNotice.body is required when the notice is on");
    if (notice.linkHref && !isHttps(notice.linkHref)) errors.push("leasing.preFeeScreeningNotice.linkHref must be a full https address");
    if (Boolean(notice.linkHref) !== Boolean(notice.linkLabel)) errors.push("leasing.preFeeScreeningNotice needs both linkHref and linkLabel, or neither");
  }
  return errors;
}

/** Shown before any apply link where the city, county or state requires it. */
export function buildScreeningNotice(leasing) {
  const notice = leasing?.preFeeScreeningNotice;
  if (!notice?.enabled) return null;
  return { heading: notice.heading ?? "Screening and application fee notice", body: notice.body, linkHref: notice.linkHref ?? null, linkLabel: notice.linkLabel ?? null };
}

/** An AppFolio address that leads to a lease. The resident portal (/connect) is not one. */
export function isLeasingLink(href) {
  try { const url = new URL(href); return /(?:^|\.)appfolio\.com$/i.test(url.hostname) && !/^\/connect(?:\/|$)/i.test(url.pathname); } catch { return false; }
}

/** The link as written in the page. The tracking script puts the visit's own source in it on a click. */
export function withLeadSource(href, source) {
  if (!isLeasingLink(href)) return href;
  const url = new URL(href);
  url.searchParams.set("source", source);
  return url.href;
}
