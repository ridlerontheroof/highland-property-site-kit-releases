/**
 * Resident portal (STD-2026-4, KP-43): the Residents page and the "Resident
 * Portal" link in the navigation bar. The address comes from
 * `leasing.residentPortalUrl`. There is no default, so a wrong portal can never
 * be guessed: without it there is no link, no page, and no launch.
 */
export const PORTAL_NAV_LABEL = "Resident Portal";

export function residentPortalErrors({ config, launching }) {
  const url = config.leasing?.residentPortalUrl;
  if (url === undefined) return launching ? ["leasing.residentPortalUrl is required before launch"] : [];
  try {
    if (new URL(url).protocol === "https:") return [];
  } catch { /* reported below */ }
  return ["leasing.residentPortalUrl must be a full https address"];
}

export function buildResidents({ config }) {
  const portalUrl = config.leasing?.residentPortalUrl;
  if (!portalUrl) return null;
  const { name } = config.property, { nap } = config, phone = nap.phoneDisplay ?? nap.phone;
  const emergency = config.leasing.emergencyPhone ? ` For an after-hours emergency, call ${config.leasing.emergencyPhone}.` : "";
  return {
    portalUrl,
    navLabel: PORTAL_NAV_LABEL,
    title: "Resident Portal: Rent and Maintenance",
    description: `${name} residents: open the resident portal to pay rent or send a maintenance request, or call ${phone}.`,
    intro: "Pay rent and send maintenance requests in FolioSpace, our resident portal. It opens in a new tab with Highland Partners' sign-in page.",
    buttonLabel: "Open the resident portal",
    items: [
      { title: "Pay rent", text: "Sign in to the portal to pay online." },
      { title: "Request maintenance", text: `Sign in to the portal and send a request. For an emergency such as fire or a gas smell, leave the building and call 911 first.${emergency}` },
      { title: "Can't sign in?", text: `Use "Forgot your password?" on the sign-in page, or call ${phone}.` },
    ],
    faq: {
      question: `How do I pay rent or request maintenance at ${name}?`,
      answer: `Sign in to the resident portal to pay rent or send a maintenance request. You'll find the link on the Residents page. If you can't sign in, call ${phone}.`,
    },
  };
}
