/** No tracking ID, account ID, setting name or unfilled token may be readable on a page (KP-37). */
import { parseText } from "../seo/page-text.mjs";

const RULES = [
  ["Google Tag Manager ID", /\bGTM-[A-Z0-9]{4,}\b/],
  ["Google Analytics ID", /\bG-[A-Z0-9]{6,}\b/],
  ["Google Ads ID", /\bAW-\d{6,}\b/],
  ["Replit address", /\b[\w.-]+\.(?:replit\.app|replit\.dev|repl\.co)\b/i],
  ["setting name", /\b(?:APPFOLIO|VITE|REPLIT|GMAIL|INDEXNOW|GOOGLE)_[A-Z0-9_]+\b|\b(?:DATABASE_URL|SESSION_SECRET|LEASING_INBOX_EMAIL|SEED_ALERT_EMAIL)\b/],
  ["unfilled token", /\{\{[^}]*\}\}|__[A-Z][A-Z0-9_]*__|\[(?:INSERT|TODO|PLACEHOLDER|CONFIRM)\b[^\]]*\]|\bREPLACE_ME\b/i],
];

export function visibleIdErrors({ config, pages, allowConfirm = false }) {
  const { database, tourUnitId } = config.appfolio;
  const accountIds = [database, tourUnitId].filter(Boolean).map(String);
  const errors = [];
  for (const { path, html } of pages) for (const text of parseText(html).texts) {
    for (const [kind, pattern] of RULES) {
      const hit = text.match(pattern);
      if (hit && !(allowConfirm && /^\[CONFIRM/i.test(hit[0]))) errors.push(`${path} shows a ${kind}: "${hit[0]}"`);
    }
    for (const id of accountIds) if (text.split(/[^\w-]+/).includes(id)) errors.push(`${path} shows the AppFolio identifier "${id}"`);
  }
  return errors;
}
