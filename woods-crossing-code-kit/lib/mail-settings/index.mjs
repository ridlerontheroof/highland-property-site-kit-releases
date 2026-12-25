/**
 * A site with a form and no mail settings saves leads that nobody sees. The
 * publish check names what is missing. Addresses may come from the environment
 * or the property config; the password only from the Replit Secret.
 */
export function mailSettingErrors({ config, env, paths }) {
  if (!paths.contact && !paths.scheduleTour) return [];
  const settings = {
    GMAIL_APP_PASSWORD: env.GMAIL_APP_PASSWORD,
    GMAIL_SMTP_USER: env.GMAIL_SMTP_USER || config.email?.senderAddress,
    LEASING_INBOX_EMAIL: env.LEASING_INBOX_EMAIL || config.email?.leasingInbox,
    SEED_ALERT_EMAIL: env.SEED_ALERT_EMAIL || config.email?.alertInbox,
  };
  const missing = Object.entries(settings).filter(([, value]) => !String(value ?? "").trim()).map(([name]) => name);
  return missing.length ? [`The site has a contact form but cannot send email. Missing mail settings: ${missing.join(", ")}. See config/env-vars.md.`] : [];
}
