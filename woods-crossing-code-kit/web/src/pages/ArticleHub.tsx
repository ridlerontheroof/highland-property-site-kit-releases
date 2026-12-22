import { Link } from "wouter";
import { PageHeader } from "../components/PageHeader";
import { siteFacts, verifiedContent } from "../data/generated";
import type { ArticleCollection } from "../data/siteTypes";
import { ARTICLE_HUBS } from "../lib/articles";

/** Lists one collection. An empty collection has no page, so there is always something to list. */
function ArticleHub({ collection }: { collection: ArticleCollection }) {
  const { heading, intro } = ARTICLE_HUBS[collection];
  return (
    <div className="py-24 px-4 md:px-8 max-w-5xl mx-auto w-full">
      <PageHeader title={heading}>{intro}</PageHeader>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {verifiedContent[collection].map((article) => (
          <li key={article.slug} className="relative p-8 border bg-card rounded-sm hover:border-primary transition-colors">
            <h2 className="text-2xl font-serif mb-3">
              <Link href={`${siteFacts.paths[collection]}/${article.slug}`} className="after:absolute after:inset-0">{article.title}</Link>
            </h2>
            <p className="text-muted-foreground leading-relaxed">{article.excerpt}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const Knowledge = () => <ArticleHub collection="knowledge" />;
export const Blog = () => <ArticleHub collection="blog" />;
export const NeighborhoodGuides = () => <ArticleHub collection="neighborhoodGuides" />;
