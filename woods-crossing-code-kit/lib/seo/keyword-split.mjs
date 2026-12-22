/** Sister properties must not compete for the same search terms (KP-45). */
import { parseText } from "./page-text.mjs";

export function sisterPropertyErrors(seo) {
  return (seo?.sisterProperties ?? []).flatMap((sister, index) => {
    const label = `seo.sisterProperties[${index}]`;
    if (!sister?.name?.trim()) return [`${label} needs a name`];
    return Array.isArray(sister.ownedHeadTerms) && sister.ownedHeadTerms.length && sister.ownedHeadTerms.every((term) => term?.trim()) ? [] : [`${label}.ownedHeadTerms must list the terms ${sister.name} owns`];
  });
}

const wholeTerm = (term) => new RegExp(`(?<![\\p{L}\\p{N}])${term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu");

/** Checks the title, meta description and h1 of each built page. */
export function keywordSplitErrors({ sisterProperties = [], pages }) {
  const owned = sisterProperties.flatMap(({ name, ownedHeadTerms }) => ownedHeadTerms.map((term) => ({ name, term, pattern: wholeTerm(term) })));
  if (!owned.length) return [];
  const errors = [];
  for (const { path, html } of pages) {
    const { title, description, h1 } = parseText(html);
    for (const [place, text] of [["title", title], ["meta description", description], ["h1", h1]]) {
      for (const { name, term, pattern } of owned) if (pattern.test(text)) errors.push(`${path} ${place} uses "${term}", which ${name} owns: "${text}"`);
    }
  }
  return errors;
}
