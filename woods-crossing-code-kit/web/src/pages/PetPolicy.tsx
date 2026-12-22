import { Link } from "wouter";
import { FaqList } from "../components/FaqList";
import { FeeTable } from "../components/FeeTable";
import { NotFound } from "../components/NotFound";
import { siteFacts } from "../data/generated";

function TextList({ heading, items }: { heading: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mb-16">
      <h2 className="text-2xl md:text-3xl font-serif mb-6">{heading}</h2>
      <ul className="list-disc pl-5 text-muted-foreground leading-relaxed space-y-3">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </section>
  );
}

export default function PetPolicy() {
  const { pets, paths } = siteFacts;
  if (!pets) return <NotFound />;

  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <header className="mb-16">
        <h1 className="text-4xl md:text-6xl font-serif tracking-tight mb-6">{pets.headline}</h1>
        <p className="text-xl text-muted-foreground leading-relaxed">{pets.intro}</p>
      </header>

      <TextList heading="Pet policy" items={pets.points} />

      {pets.feeLines.length > 0 && (
        <section className="mb-16">
          <h2 className="text-2xl md:text-3xl font-serif mb-6">Pet fees</h2>
          <FeeTable label="Pet fees" lines={pets.feeLines} />
          {paths.fees && <p className="mt-4"><Link href={paths.fees} className="text-primary underline">See all fees and costs</Link></p>}
        </section>
      )}

      <section className="mb-16">
        <h2 className="text-2xl md:text-3xl font-serif mb-6">Assistance animals</h2>
        <p className="text-muted-foreground leading-relaxed">{pets.assistanceAnimalNote}</p>
      </section>

      {pets.cityLicense && (
        <section className="mb-16">
          <h2 className="text-2xl md:text-3xl font-serif mb-6">City license</h2>
          <p className="text-muted-foreground leading-relaxed">{pets.cityLicense}</p>
        </section>
      )}

      <TextList heading="For dogs" items={pets.dogAmenities} />
      <TextList heading="Off-leash areas" items={pets.offLeashAreas} />
      <FaqList heading="Questions about pets" faqs={pets.faqs} />
    </div>
  );
}
