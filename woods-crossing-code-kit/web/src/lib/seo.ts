import { COMPANY_LEGAL_NAME, COMPANY_NAME } from "../../../lib/company/index.mjs";
import { apartmentFromPath } from "../../../lib/live-pages.mjs";
import { quotesRent } from "../../../lib/prices/index.mjs";
import { shareImagePath } from "../../../lib/seo/share-image.mjs";
import { config, siteFacts, verifiedContent } from "../data/generated";
import type { Article, ArticleCollection, Faq, FloorPlan, PageKey } from "../data/siteTypes";
import { ARTICLE_HUBS } from "./articles";
import { planPath, planSize } from "./format";
import { homeFaqs } from "./homeFaqs";

const { paths, routes, pets, fees, residents, legal } = siteFacts;
const { name } = config.property, { nap, seo } = config;
const ORIGIN = config.identity.canonicalOrigin.replace(/\/$/, "");
const COLLECTIONS = Object.keys(ARTICLE_HUBS) as ArticleCollection[];

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export interface SeoModel { title: string; description: string; canonical: string; jsonLd: object[] }

/** Title, description and main structured data of one page. `jsonLd` gets its context and address added below. */
interface PageSeo { title: string; description: string; jsonLd?: Record<string, unknown> }

const provider = {
  "@type": ["ApartmentComplex", "LocalBusiness"],
  name,
  parentOrganization: { "@type": "Organization", name: COMPANY_NAME, legalName: COMPANY_LEGAL_NAME },
  url: ORIGIN,
  telephone: nap.phone,
  address: { "@type": "PostalAddress", streetAddress: nap.streetAddress, addressLocality: nap.locality, addressRegion: nap.region, postalCode: nap.postalCode, addressCountry: nap.country },
  petsAllowed: pets?.accepted,
  openingHoursSpecification: siteFacts.openingHours ?? undefined,
};

/** Search engines keep an answer after the rent in it changes, so the answer stays on the page only. */
const withoutRent = (faqs: Faq[]) => faqs.filter(({ question, answer }) => !quotesRent(question) && !quotesRent(answer));
const faqEntities = (faqs: Faq[]) => withoutRent(faqs).map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } }));
const itemList = (items: object[]) => ({ "@type": "ItemList", itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, ...item })) });

function hubSeo(collection: ArticleCollection): PageSeo {
  const { heading } = ARTICLE_HUBS[collection];
  return {
    title: heading,
    description: `${heading} for ${name}. ${seo.defaultDescription}`,
    jsonLd: { "@type": "CollectionPage", mainEntity: itemList(verifiedContent[collection].map((article) => ({ url: `${ORIGIN}${paths[collection]}/${article.slug}` }))) },
  };
}

const PAGE_SEO: Record<PageKey, () => PageSeo> = {
  home: () => ({ title: name, description: verifiedContent.home.description, jsonLd: provider }),
  availableUnits: () => ({ title: "Available Apartments", description: `See which apartments are listed at ${name} in ${nap.locality}, with rent and move-in dates when homes are open, or join the waitlist.`, jsonLd: { "@type": "CollectionPage", about: provider } }),
  floorPlans: () => ({
    title: "Floor Plans",
    description: `Compare floor plans at ${name}. ${seo.defaultDescription}`,
    jsonLd: { "@type": "CollectionPage", mainEntity: itemList(verifiedContent.floorPlans.map((plan) => ({ url: `${ORIGIN}${planPath(plan)}` }))) },
  }),
  amenities: () => ({
    title: "Amenities",
    description: `Amenities at ${name}. ${seo.defaultDescription}`,
    jsonLd: { "@type": "WebPage", mainEntity: itemList(verifiedContent.amenities.map(({ title, description }) => ({ name: title, description }))) },
  }),
  neighborhood: () => ({ title: "Neighborhood", description: `Explore the neighborhood around ${name}.` }),
  gallery: () => ({
    title: "Photo Gallery",
    description: `Photo gallery for ${name}. ${seo.defaultDescription}`,
    jsonLd: { "@type": "CollectionPage", mainEntity: itemList(verifiedContent.gallery.map(({ src, alt }) => ({ image: `${ORIGIN}${src}`, name: alt }))) },
  }),
  fees: () => ({
    title: "Fees and Costs",
    // No amounts here: search engines keep showing an old description after a fee changes.
    description: `What it costs to live at ${name}: rent, monthly charges, deposit, application and move-in fees, parking, storage${pets?.accepted ? ", pets" : ""} and insurance.`,
    jsonLd: { "@type": "FAQPage", mainEntity: faqEntities(fees?.faqs ?? []) },
  }),
  petPolicy: () => ({
    title: pets!.title,
    description: pets!.description,
    jsonLd: { "@type": pets!.faqs.length ? "FAQPage" : "WebPage", about: provider, mainEntity: pets!.faqs.length ? faqEntities(pets!.faqs) : undefined },
  }),
  faqs: () => ({ title: "Frequently Asked Questions", description: `FAQs for ${name}. ${seo.defaultDescription}`, jsonLd: { "@type": "FAQPage", mainEntity: faqEntities(siteFacts.faqs) } }),
  // Google supplies the reviews, so no rating is claimed in structured data.
  reviews: () => ({ title: "Reviews", description: `Live Google reviews of ${name}, shown without filtering.` }),
  contact: () => ({ title: "Contact Us", description: `Contact ${name} to schedule a tour or learn more.`, jsonLd: { "@type": "ContactPage", about: provider } }),
  scheduleTour: () => ({ title: "Schedule a Tour", description: `Choose a time to tour ${name} at ${nap.streetAddress}, ${nap.locality}.` }),
  residents: () => ({ title: residents!.title, description: residents!.description }),
  knowledge: () => hubSeo("knowledge"),
  blog: () => hubSeo("blog"),
  neighborhoodGuides: () => hubSeo("neighborhoodGuides"),
  privacy: () => legal.pages.privacy,
  terms: () => legal.pages.terms,
  accessibility: () => legal.pages.accessibility,
  sitemap: () => ({ title: "Sitemap", description: `Every public page on the ${name} website.` }),
};

const planSeo = (plan: FloorPlan): PageSeo => ({
  title: `${plan.name} Floor Plan`,
  description: `${plan.name} floor plan at ${name}: ${planSize(plan)}.`,
  jsonLd: {
    "@type": "FloorPlan",
    isPlanForApartment: provider,
    numberOfBedrooms: plan.beds,
    numberOfBathroomsTotal: plan.baths,
    floorSize: { "@type": "QuantitativeValue", value: plan.sqft, unitCode: "FTK" },
    image: plan.image && `${ORIGIN}${plan.image}`,
  },
});

const articleSeo = (article: Article, collection: ArticleCollection): PageSeo => ({
  title: article.title,
  description: article.excerpt,
  jsonLd: { "@type": ARTICLE_HUBS[collection].schemaType, headline: article.title, description: article.excerpt, articleBody: quotesRent(article.content) ? undefined : article.content, publisher: provider },
});

interface Found extends PageSeo { trail: Array<{ name: string; path: string }>; faqs?: Faq[] }

function findPage(path: string): Found | null {
  const key = routes.find((route) => route.path === path)?.key;
  if (key) {
    const page = PAGE_SEO[key]();
    return key === "home" ? { ...page, trail: [], faqs: homeFaqs } : { ...page, trail: [{ name: page.title, path }] };
  }
  const plan = verifiedContent.floorPlans.find((entry) => planPath(entry) === path);
  if (plan) return { ...planSeo(plan), trail: [{ name: "Floor Plans", path: paths.floorPlans }, { name: plan.name, path }] };
  for (const collection of COLLECTIONS) {
    const hub = paths[collection], article = hub && verifiedContent[collection].find((entry) => `${hub}/${entry.slug}` === path);
    if (article) return { ...articleSeo(article, collection), trail: [{ name: ARTICLE_HUBS[collection].heading, path: hub }, { name: article.title, path }], faqs: article.faqs };
  }
  return null;
}

/** An apartment comes and goes, so its page stays out of the sitemap and the AI files. */
function apartmentSeo(path: string): Found | null {
  const encoded = apartmentFromPath(path, paths.availableUnits!);
  if (!encoded) return null;
  let number = encoded;
  try { number = decodeURIComponent(encoded); } catch { /* shown as written */ }
  return { title: `Apartment ${number}`, description: `Apartment ${number} at ${name} in ${nap.locality}.`, trail: [{ name: "Available Apartments", path: paths.availableUnits! }, { name: `Apartment ${number}`, path }] };
}

export function buildSeo(path: string): SeoModel {
  const canonical = `${ORIGIN}${path}`, page = findPage(path) ?? apartmentSeo(path);
  if (!page) return { title: "Page not found", description: seo.defaultDescription, canonical, jsonLd: [] };
  const context = { "@context": "https://schema.org" };
  const jsonLd: object[] = [{ ...context, "@type": "WebPage", name: page.title, url: canonical, ...page.jsonLd }];
  if (withoutRent(page.faqs ?? []).length) jsonLd.push({ ...context, "@type": "FAQPage", mainEntity: faqEntities(page.faqs!) });
  if (page.trail.length) {
    const crumbs = [{ name: "Home", path: "" }, ...page.trail];
    jsonLd.push({ ...context, "@type": "BreadcrumbList", itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: `${ORIGIN}${crumb.path}` })) });
  }
  return { title: `${page.title} ${seo.defaultTitleSuffix}`, description: page.description, canonical, jsonLd };
}

const sharePath = shareImagePath(config, verifiedContent);

export function renderHeadTags({ title, description, canonical, jsonLd }: SeoModel) {
  const share = sharePath ? `\n<meta property="og:image" content="${esc(new URL(sharePath, `${ORIGIN}/`).href)}">` : "";
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(seo.ogSiteName)}">${share}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
${jsonLd.length ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>` : ""}`;
}
