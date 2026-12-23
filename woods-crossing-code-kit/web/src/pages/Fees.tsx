import { Link } from "wouter";
import { FaqList } from "../components/FaqList";
import { FeeTable } from "../components/FeeTable";
import { NotFound } from "../components/NotFound";
import { ListUpdated } from "../components/UnitList";
import { config, siteFacts, verifiedContent } from "../data/generated";
import { unitsForPlan, useAvailability } from "../lib/availability";
import { longDate, planPath } from "../lib/format";

export default function Fees() {
  const { fees, paths, rentDisclosures } = siteFacts;
  const { data, error } = useAvailability(Boolean(fees));
  if (!fees) return <NotFound />;

  const startingRent = (plan: (typeof verifiedContent.floorPlans)[number]) => {
    if (error) return "Contact the leasing office.";
    if (!data) return "See live rents on the floor plan page.";
    const rents = unitsForPlan(data.units, plan).flatMap((unit) => (typeof unit.rent === "number" ? [unit.rent] : []));
    return rents.length ? `From $${Math.min(...rents).toLocaleString("en-US")} per month.` : "None listed right now.";
  };

  return (
    <div className="py-24 px-4 md:px-8 max-w-4xl mx-auto w-full">
      <header className="mb-16">
        <h1 className="text-4xl md:text-6xl font-serif tracking-tight mb-6">Fees and Costs</h1>
        <p className="text-xl text-muted-foreground leading-relaxed">
          What it costs to apply, move in and live at {config.property.name}.
        </p>
        <p className="mt-4 text-muted-foreground">{fees.pricingRule}</p>
      </header>

      <section className="mb-16">
        <h2 className="text-2xl md:text-3xl font-serif mb-6">Rent by home type</h2>
        <ul className="border rounded-sm divide-y bg-card">
          {verifiedContent.floorPlans.map((plan) => (
            <li key={plan.id} className="px-6 py-4">
              <Link href={planPath(plan)} className="font-medium text-primary underline">{plan.name}</Link>
              <p className="text-muted-foreground">{startingRent(plan)}</p>
              {rentDisclosures[String(plan.beds)] && <p className="text-sm text-muted-foreground">{rentDisclosures[String(plan.beds)]}</p>}
            </li>
          ))}
        </ul>
        <ListUpdated updatedAt={data?.updatedAt} />
      </section>

      {fees.sections.map((section) => (
        <section key={section.id} id={section.id} className="mb-16">
          <h2 className="text-2xl md:text-3xl font-serif mb-6">{section.heading}</h2>
          <FeeTable label={section.heading} lines={section.lines} />
          {section.note && <p className="mt-4 text-muted-foreground">{section.note}</p>}
          {section.id === "pets" && paths.petPolicy && (
            <p className="mt-4"><Link href={paths.petPolicy} className="text-primary underline">Read the pet policy</Link></p>
          )}
        </section>
      ))}

      {(fees.includedInRent.length > 0 || fees.residentPaidUtilities.length > 0) && (
        <section className="mb-16 grid grid-cols-1 md:grid-cols-2 gap-8">
          {fees.includedInRent.length > 0 && (
            <div>
              <h2 className="text-2xl font-serif mb-4">Included in rent</h2>
              <ul className="list-disc pl-5 text-muted-foreground space-y-2">{fees.includedInRent.map((entry) => <li key={entry}>{entry}</li>)}</ul>
            </div>
          )}
          {fees.residentPaidUtilities.length > 0 && (
            <div>
              <h2 className="text-2xl font-serif mb-4">Paid by the resident</h2>
              <ul className="list-disc pl-5 text-muted-foreground space-y-2">{fees.residentPaidUtilities.map((entry) => <li key={entry}>{entry}</li>)}</ul>
            </div>
          )}
        </section>
      )}

      <FaqList heading="Questions about costs" faqs={fees.faqs} />

      <p className="mt-16 text-sm text-muted-foreground">
        Confirmed on {longDate(fees.confirmedOn)}. <Link href={paths.contact} className="text-primary underline">Contact the leasing office</Link> to confirm current terms before you apply.
      </p>
    </div>
  );
}
