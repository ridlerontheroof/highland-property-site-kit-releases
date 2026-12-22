import { Link, useParams } from "wouter";
import { FaqList } from "../components/FaqList";
import { NotFound } from "../components/NotFound";
import { TravelTimes } from "../components/TravelTimes";
import { siteFacts, verifiedContent } from "../data/generated";
import type { ArticleCollection } from "../data/siteTypes";
import { ARTICLE_HUBS } from "../lib/articles";
import { longDate } from "../lib/format";

const { paths, travel } = siteFacts;
const NEXT_STEPS = ([["neighborhood", "Explore the neighborhood"], ["floorPlans", "See floor plans"], ["contact", "Contact the leasing office"]] as const)
  .flatMap(([key, label]) => (paths[key] ? [{ href: paths[key], label }] : []));

function ArticlePage({ collection }: { collection: ArticleCollection }) {
  const { slug } = useParams<{ slug: string }>();
  const article = verifiedContent[collection].find((entry) => entry.slug === slug);
  const hub = paths[collection];
  if (!article || !hub) return <NotFound />;

  const facts = travel?.facts.filter((fact) => article.travelFacts?.includes(fact.id)) ?? [];
  const related = verifiedContent[collection].filter((entry) => entry !== article).slice(0, 3);

  return (
    <article className="py-24 px-4 md:px-8 max-w-3xl mx-auto w-full">
      <p className="mb-6 text-sm"><Link href={hub} className="text-primary underline">{ARTICLE_HUBS[collection].heading}</Link></p>
      <header className="mb-12">
        <h1 className="text-4xl md:text-5xl font-serif tracking-tight mb-6">{article.title}</h1>
        <p className="text-xl text-muted-foreground">{article.excerpt}</p>
      </header>
      <div className="mb-16 space-y-4 text-lg leading-relaxed">
        {article.content.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <TravelTimes heading="Travel times" facts={facts} />
      <FaqList heading="Related questions" faqs={article.faqs ?? []} />
      {article.sources && article.sources.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-serif mb-4">Sources</h2>
          <ul className="list-disc pl-5 text-muted-foreground space-y-2">
            {article.sources.map((source) => (
              <li key={source.title}>{source.url ? <a href={source.url} className="underline">{source.title}</a> : source.title}, checked {longDate(source.checkedOn)}</li>
            ))}
          </ul>
        </section>
      )}
      <nav aria-label="Read next" className="mt-16 border-t pt-8">
        <h2 className="text-2xl font-serif mb-4">Read next</h2>
        <ul className="space-y-2">
          {[...related.map((entry) => ({ href: `${hub}/${entry.slug}`, label: entry.title })), ...NEXT_STEPS].map(({ href, label }) => <li key={href}><Link href={href} className="text-primary underline">{label}</Link></li>)}
        </ul>
      </nav>
    </article>
  );
}

export const KnowledgeArticle = () => <ArticlePage collection="knowledge" />;
export const BlogArticle = () => <ArticlePage collection="blog" />;
export const NeighborhoodGuide = () => <ArticlePage collection="neighborhoodGuides" />;
