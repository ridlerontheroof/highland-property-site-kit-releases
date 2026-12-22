import type { ArticleCollection } from "../data/siteTypes";

/** Names of the article sections, shared by the pages and their search tags. */
export const ARTICLE_HUBS: Record<ArticleCollection, { heading: string; intro: string; schemaType: "Article" | "BlogPosting" }> = {
  knowledge: { heading: "Knowledge Center", intro: "Answers to common questions about renting here.", schemaType: "Article" },
  blog: { heading: "Property Journal", intro: "News and updates from our community.", schemaType: "BlogPosting" },
  neighborhoodGuides: { heading: "Neighborhood Guides", intro: "Getting to know the area.", schemaType: "Article" },
};
