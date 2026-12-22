import { siteFacts } from "../data/generated";

/** The first questions from the FAQ page. The home page shows them and lists the same ones for search engines. */
export const homeFaqs = siteFacts.paths.faqs ? siteFacts.faqs.slice(0, 4) : [];
