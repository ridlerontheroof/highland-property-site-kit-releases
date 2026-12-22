/**
 * Visitor measurement for the pages. The tracking script in each page's head
 * (lib/tracking) does the work: it remembers where the visit came from, sends
 * events to Google Tag Manager, and follows clicks on phone numbers and links
 * to other sites (`phone_click`, `outbound_click`). Mark a link with
 * `data-cta-location` and `data-link-type` to say where it sits and what it is.
 */
type FormType = "contact" | "tour" | "apply";

interface SiteTracking {
  visitSource(): string;
  pageView(path: string): void;
  lead(type: FormType): void;
  formError(type: FormType, stage: "validation" | "network" | "server"): void;
}

declare global {
  interface Window { siteTracking?: SiteTracking }
}

const tracking = () => (typeof window === "undefined" ? undefined : window.siteTracking);

export const trackPageView = (path: string) => tracking()?.pageView(path);
/** Sends `generate_lead`. Never pass a name, email, phone number or message. */
export const trackLead = (type: FormType) => tracking()?.lead(type);
export const trackFormError = (type: FormType, stage: "validation" | "network" | "server") => tracking()?.formError(type, stage);
/** The lead source sent with a form, such as "Website (GoogleAds)". */
export const getVisitSource = () => tracking()?.visitSource();
