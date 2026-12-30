import type { PropertyConfig } from "@highland/property-config";

/** Turns the selected property config into the settings the API reads. Environment values win, except preview mode. */
export function applySelectedConfig(config: PropertyConfig): void {
  const scheduleTour = (config as PropertyConfig & { scheduleTour?: { closedDates?: string[]; minimumNoticeHours?: number } }).scheduleTour;
  const setDefault = (name: string, value: string) => { if (!process.env[name]) process.env[name] = value; };
  setDefault("APPFOLIO_DATABASE", config.appfolio.database);
  setDefault("APPFOLIO_PROPERTY_NAME", config.appfolio.propertyName);
  setDefault("APPFOLIO_LEAD_SOURCE_DEFAULT", config.appfolio.leadSourceDefault);
  if (config.appfolio.tourUnitName) setDefault("TOUR_UNIT_NAMES", config.appfolio.tourUnitName);
  setDefault("PROPERTY_TIMEZONE", config.nap.timezone);
  setDefault("SITE_URL", config.identity.canonicalOrigin);
  setDefault("ALLOWED_ORIGIN", config.identity.canonicalOrigin);
  setDefault("PROPERTY_NAME", config.property.name);
  setDefault("PROPERTY_SLUG", config.property.slug);
  setDefault("GMAIL_SMTP_USER", config.email.senderAddress);
  setDefault("LEASING_INBOX_EMAIL", config.email.leasingInbox);
  setDefault("SEED_ALERT_EMAIL", config.email.alertInbox);
  setDefault("VITE_GA4_MEASUREMENT_ID", config.analytics.ga4MeasurementId);
  if (config.analytics.gtmContainerId) setDefault("VITE_GTM_CONTAINER_ID", config.analytics.gtmContainerId);
  if (config.analytics.utmStorageKey) setDefault("VITE_UTM_STORAGE_KEY", config.analytics.utmStorageKey);
  if (scheduleTour?.closedDates?.length) setDefault("TOUR_CLOSED_DATES", scheduleTour.closedDates.join(","));
  if (scheduleTour?.minimumNoticeHours) setDefault("TOUR_MINIMUM_NOTICE_HOURS", String(scheduleTour.minimumNoticeHours));
  // A test site stays a test site whatever the environment says.
  if (config.siteMode === "preview") process.env.SITE_MODE = "preview";
}
