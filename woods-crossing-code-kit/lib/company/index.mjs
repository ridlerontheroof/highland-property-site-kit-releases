/** The company's two names (KP-50). The full legal name is for legal pages and fine print only. */
export const COMPANY_NAME = "Highland Partners";
export const COMPANY_LEGAL_NAME = "Highland Real Estate Partners LLC";

/** The full name in any other form: with a comma, or without "LLC". */
const WRONG_FORM = /Highland Real Estate Partners(?! LLC)/;
const FINE_PRINT = /<footer\b[\s\S]*?<\/footer>/gi;

/**
 * `pages` are built pages, `files` are [name, text] pairs of published text.
 * Outside the legal pages and the footer, people read "Highland Partners".
 * Structured data may carry the full name as legalName.
 */
export function companyNameErrors({ pages, files = [], legalPaths = [] }) {
  const errors = [];
  for (const [name, text] of [...pages.map((page) => [page.path, page.html]), ...files]) {
    if (WRONG_FORM.test(text)) errors.push(`${name} writes the company's legal name wrongly; use "${COMPANY_LEGAL_NAME}" with no comma`);
  }
  for (const { path, html } of pages) {
    if (legalPaths.includes(path)) continue;
    const main = html.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1] ?? "";
    if (main.replace(FINE_PRINT, "").includes(COMPANY_LEGAL_NAME)) errors.push(`${path} uses the legal name in page text; write "${COMPANY_NAME}"`);
  }
  return errors;
}
