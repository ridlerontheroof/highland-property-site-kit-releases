import { quotesRent } from "../../../lib/prices/index.mjs";
import { siteFacts } from "../data/generated";

/** The first questions from the FAQ page. The home page shows them and lists the same ones for search engines.
 *  An answer that quotes a rent stays on the FAQ page: the home page shows no rent (owner decision, 2026-12-27). */
export const homeFaqs = siteFacts.paths.faqs ? siteFacts.faqs.filter(({ question, answer }) => !quotesRent(question) && !quotesRent(answer)).slice(0, 4) : [];
