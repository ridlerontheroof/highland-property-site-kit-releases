import type { Faq } from "../data/siteTypes";

export function FaqList({ heading, faqs }: { heading: string; faqs: Faq[] }) {
  if (faqs.length === 0) return null;
  return (
    <section className="mt-16">
      <h2 className="text-2xl md:text-3xl font-serif mb-8">{heading}</h2>
      <div className="space-y-8">
        {faqs.map((faq) => (
          <div key={faq.question} className="pb-8 border-b last:border-0">
            <h3 className="text-xl font-medium mb-3 text-foreground">{faq.question}</h3>
            <p className="text-muted-foreground leading-relaxed">{faq.answer}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
