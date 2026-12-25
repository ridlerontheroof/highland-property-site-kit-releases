import { Link } from "wouter";
import { PageHeader } from "../components/PageHeader";
import { PriceFootnote } from "../components/Prices";
import { RentDisclosure } from "../components/RentDisclosure";
import { ListUpdated, ScreeningNotice, UnitList } from "../components/UnitList";
import { config, siteFacts, verifiedContent } from "../data/generated";
import { type AvailableUnit, unitsForPlan, useAvailability } from "../lib/availability";
import { planPath, planSize } from "../lib/format";

function UnitDetails({ unit }: { unit: AvailableUnit }) {
  const plan = verifiedContent.floorPlans.find((entry) => unitsForPlan([unit], entry).length > 0);
  return (
    <>
      <p className="text-muted-foreground">
        {planSize({ beds: unit.bedrooms, baths: unit.bathrooms, sqft: unit.sqft })}
        {plan && <> (<Link href={planPath(plan)} className="text-primary underline">{plan.name}</Link>)</>}
      </p>
      <RentDisclosure beds={unit.bedrooms} />
    </>
  );
}

export default function AvailableUnits() {
  const { data, isLoading, error } = useAvailability();
  return (
    <div className="py-24 px-4 md:px-8 max-w-5xl mx-auto w-full">
      <PageHeader title="Available Apartments">Homes you can apply for now at {config.property.name}, with current rent and move-in dates.</PageHeader>
      <ScreeningNotice />
      <section className="border rounded-sm bg-card" aria-label="Available apartments">
        <UnitList
          units={data?.units ?? []}
          isLoading={isLoading}
          error={error}
          emptyText="No apartments are listed right now. Apply or join the waitlist and the leasing office will tell you when a home opens up."
          details={(unit) => <UnitDetails unit={unit} />}
        />
      </section>
      <PriceFootnote checkedOn={data?.units.some((unit) => typeof unit.rent === "number") ? data.updatedAt : null} />
      <ListUpdated updatedAt={data?.updatedAt} />
      <p className="mt-8"><Link href={siteFacts.paths.floorPlans} className="text-primary underline">Compare all floor plans</Link></p>
    </div>
  );
}
