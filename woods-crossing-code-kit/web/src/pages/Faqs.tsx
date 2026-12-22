import { PageHeader } from "../components/PageHeader";
import { siteFacts } from "../data/generated";

export default function Faqs() {
  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <PageHeader title="Frequently Asked Questions" />
      <div className="space-y-8">
        {siteFacts.faqs.map((faq) => (
          <div key={faq.question} className="pb-8 border-b last:border-0">
            <h2 className="text-xl font-medium mb-3 text-foreground">{faq.question}</h2>
            <p className="text-muted-foreground leading-relaxed">{faq.answer}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
