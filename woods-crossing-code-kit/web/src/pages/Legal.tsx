import { PageHeader } from "../components/PageHeader";
import { siteFacts } from "../data/generated";
import type { LegalPageKey } from "../data/siteTypes";
import { longDate } from "../lib/format";

function LegalPage({ page }: { page: LegalPageKey }) {
  const { effectiveDate, pages } = siteFacts.legal;
  const { title, sections } = pages[page];
  return (
    <div className="py-24 px-4 md:px-8 max-w-3xl mx-auto w-full">
      <PageHeader title={title}>{effectiveDate && `Last updated: ${longDate(effectiveDate)}`}</PageHeader>
      <div className="space-y-12 leading-relaxed text-muted-foreground">
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="space-y-4">
            <h2 className="text-2xl font-serif text-foreground">{section.heading}</h2>
            {section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.bullets && <ul className="list-disc pl-5 space-y-2">{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
            {section.afterBullets?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}

export const Privacy = () => <LegalPage page="privacy" />;
export const Terms = () => <LegalPage page="terms" />;
export const Accessibility = () => <LegalPage page="accessibility" />;
