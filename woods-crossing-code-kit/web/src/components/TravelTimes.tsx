import type { TravelFact } from "../data/siteTypes";
import { longDate } from "../lib/format";

const source = (fact: TravelFact) => `${fact.source}, ${longDate(fact.measuredOn)}`;

/** Travel times always show where they come from and when they were measured. */
export function TravelTimes({ heading, facts }: { heading: string; facts: TravelFact[] }) {
  if (facts.length === 0) return null;
  const sources = [...new Set(facts.map(source))];
  return (
    <section className="mb-16">
      <h2 className="text-2xl md:text-3xl font-serif mb-6">{heading}</h2>
      <table aria-label={heading} className="w-full border rounded-sm text-left bg-card">
        <thead className="bg-secondary/30 border-b">
          <tr><th scope="col" className="px-6 py-4 font-medium">Place</th><th scope="col" className="px-6 py-4 font-medium">Travel time</th></tr>
        </thead>
        <tbody className="divide-y">
          {facts.map((fact) => (
            <tr key={fact.id}><th scope="row" className="px-6 py-4 font-medium">{fact.place}</th><td className="px-6 py-4 text-muted-foreground">{fact.time}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-muted-foreground">Source: {sources.join("; ")}. Times can change.</p>
    </section>
  );
}
