import { ExternalLink } from "../components/ExternalLink";
import { NotFound } from "../components/NotFound";
import { PageHeader } from "../components/PageHeader";
import { Button } from "../components/ui/button";
import { siteFacts } from "../data/generated";

export default function Residents() {
  const { residents } = siteFacts;
  if (!residents) return <NotFound />;
  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Residents">{residents.intro}</PageHeader>
      <Button asChild size="lg" className="mb-16"><ExternalLink href={residents.portalUrl} data-testid="link-resident-portal">{residents.buttonLabel}</ExternalLink></Button>
      <div className="space-y-10">
        {residents.items.map(({ title, text }) => (
          <section key={title}>
            <h2 className="text-2xl font-serif mb-3">{title}</h2>
            <p className="text-muted-foreground leading-relaxed">{text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
