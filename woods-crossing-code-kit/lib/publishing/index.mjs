/**
 * What a build may publish (KP-26, KP-27).
 *
 * An article can carry `publishOn` (a date) or `hold: true`. Until that date, or
 * while it is held, the article is left out before anything else reads the
 * content, so it cannot reach a route, a sitemap, an AI file or a link.
 *
 * `siteMode: "preview"` marks a test site. It asks search engines to stay away
 * and can never pass a launch check.
 */
export const ARTICLE_COLLECTIONS = Object.freeze(["knowledge", "blog", "neighborhoodGuides"]);

export const isPreview = (config) => config.siteMode === "preview";

/** The date in the property's own time zone, so an article goes live at local midnight. */
export const localDate = (timezone, now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const isPublished = (article, today) => article.hold !== true && (!article.publishOn || article.publishOn <= today);

export function publishedContent(content, today) {
  const collections = ARTICLE_COLLECTIONS.map((key) => [key, (content[key] ?? []).filter((article) => isPublished(article, today)).map(({ hold, ...article }) => article)]);
  return { ...content, ...Object.fromEntries(collections) };
}

export const heldArticles = (content, today) => ARTICLE_COLLECTIONS.flatMap((key) => (content[key] ?? []).filter((article) => !isPublished(article, today)));

/** Finds a held or future article that leaked into the finished build. */
export function findLeaks(held, files) {
  const errors = [];
  for (const { slug, title } of held) for (const [name, text] of files) {
    if (new RegExp(`/${slug}(?![a-z0-9-])`).test(text) || text.includes(title)) errors.push(`${name} mentions the held article "${title}"`);
  }
  return errors;
}

const xml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** RSS for the blog, or null when the blog has no live article. */
export function generateRss({ config, content, blogPath }) {
  if (!content.blog.length) return null;
  const origin = config.identity.canonicalOrigin.replace(/\/+$/, "");
  const items = [...content.blog]
    .sort((a, b) => (b.publishOn ?? "").localeCompare(a.publishOn ?? ""))
    .map((article) => {
      const link = `${origin}${blogPath}/${article.slug}`, date = article.publishOn ? `<pubDate>${new Date(`${article.publishOn}T12:00:00Z`).toUTCString()}</pubDate>` : "";
      return `  <item><title>${xml(article.title)}</title><link>${xml(link)}</link><guid>${xml(link)}</guid>${date}<description>${xml(article.excerpt)}</description></item>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n  <title>${xml(config.property.name)}</title><link>${xml(origin + blogPath)}</link><description>${xml(config.seo.defaultDescription)}</description>\n${items.join("\n")}\n</channel></rss>\n`;
}

/** Internal words that must not reach renters. */
const INTERNAL_LANGUAGE = [
  [/\b(?:leads?|prospects?) (?:capture|funnel|nurtur\w*|gen(?:eration)?)\b/i, "sales language"],
  [/\b(?:SEO|SERP|keywords?|backlinks?|click-through)\b/i, "search marketing language"],
  [/\b(?:rent roll|NOI|cap rate|loss to lease|value-add)\b/i, "ownership language"],
  [/\b(?:kit|template|manifest|fixture|staging) (?:build|content|page|copy)\b/i, "website building language"],
  [/\b(?:TBD|FPO|coming soon|lorem ipsum)\b/i, "unfinished copy"],
];

export function renterLanguageErrors(content) {
  const errors = [], texts = [
    ["home", content.home], ...content.amenities.map((item) => [`amenity "${item.title}"`, item]), ...content.neighborhood.map((item) => [`neighborhood "${item.title}"`, item]),
    ...content.faqs.map((item) => [`question "${item.question}"`, item]), ...ARTICLE_COLLECTIONS.flatMap((key) => content[key].map((item) => [`article "${item.title}"`, item])),
  ];
  for (const [label, item] of texts) {
    const text = JSON.stringify(item);
    for (const [pattern, kind] of INTERNAL_LANGUAGE) { const hit = text.match(pattern); if (hit) errors.push(`${label} uses ${kind}: "${hit[0]}"`); }
  }
  return errors;
}
