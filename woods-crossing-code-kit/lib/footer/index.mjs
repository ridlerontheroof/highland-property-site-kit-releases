/** The standard Highland footer (KP-28, KP-36). Links come from the route table, so none can be dead. */
import { COMPANY_LEGAL_NAME, COMPANY_NAME } from "../company/index.mjs";

export const OWNERSHIP_STATEMENT = `${COMPANY_NAME} is proud to own and manage this community.`;
export const COPYRIGHT_OWNER = COMPANY_LEGAL_NAME;

export const copyrightLine = (year) => `© ${year} ${COPYRIGHT_OWNER}. All rights reserved.`;

/** The calendar year at the property, which can differ from the server's around New Year. */
export const propertyYear = (timeZone, now = new Date()) => new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" }).format(now);
export const FOOTER_THEMES = Object.freeze(["dark", "light"]);

const LEGAL_LINKS = [["privacy", "Privacy Policy"], ["accessibility", "Accessibility"], ["terms", "Terms"], ["fees", "Fee Disclosure"]];

export function footerErrors(footer) {
  if (footer?.theme !== undefined && !FOOTER_THEMES.includes(footer.theme)) return [`footer.theme must be ${FOOTER_THEMES.join(" or ")}`];
  return [];
}

export function buildFooter({ config, paths, year }) {
  const { footer } = config;
  return {
    theme: footer?.theme ?? "dark",
    ownership: footer?.ownershipStatement === false ? null : OWNERSHIP_STATEMENT,
    year: String(year),
    copyright: copyrightLine(year),
    legalLinks: [
      ...LEGAL_LINKS.filter(([key]) => paths[key]).map(([key, label]) => ({ href: paths[key], label })),
      { href: `${paths.terms}#protect-yourself-from-rental-scams`, label: "Rental Scams" },
    ],
  };
}
