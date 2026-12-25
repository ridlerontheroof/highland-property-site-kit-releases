import { Link, useParams } from "wouter";
import { FloorPlanImage } from "../components/FloorPlanImage";
import { NotFound } from "../components/NotFound";
import { PriceFootnote, pricesFor, StartingPrice } from "../components/Prices";
import { RentDisclosure } from "../components/RentDisclosure";
import { ListUpdated, ScreeningNotice, UnitList } from "../components/UnitList";
import { siteFacts, verifiedContent } from "../data/generated";
import { unitsForPlan, useAvailability } from "../lib/availability";
import { planSize } from "../lib/format";

export default function FloorPlanDetail() {
  const { slug } = useParams<{ slug: string }>();
  const plan = verifiedContent.floorPlans.find((entry) => entry.slug === slug);
  const { data, isLoading, error } = useAvailability(Boolean(plan));
  if (!plan) return <NotFound />;
  const prices = pricesFor([plan], data);

  return (
    <div className="py-24 px-4 md:px-8 max-w-5xl mx-auto w-full">
      <p className="mb-6 text-sm"><Link href={siteFacts.paths.floorPlans} className="text-primary underline">All floor plans</Link></p>
      <header className="mb-12">
        <h1 className="text-4xl md:text-5xl font-serif tracking-tight mb-4">{plan.name}</h1>
        <p className="text-xl text-muted-foreground">{planSize(plan)}</p>
        <StartingPrice price={prices.plans[plan.id]} />
        {plan.accessibilityNote && (
          <p className="mt-4 text-muted-foreground">Accessibility: {plan.accessibilityNote} <Link href={siteFacts.paths.accessibility} className="text-primary underline">More about accessibility</Link></p>
        )}
      </header>
      <ScreeningNotice />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
        <FloorPlanImage plan={plan} />
        <section className="border rounded-sm overflow-hidden bg-card">
          <div className="bg-secondary/30 px-6 py-4 border-b">
            <h2 className="font-medium text-lg">Live Availability</h2>
            <RentDisclosure beds={plan.beds} />
          </div>
          <UnitList units={unitsForPlan(data?.units, plan)} isLoading={isLoading} error={error} emptyText="No homes with this floor plan are listed right now." />
        </section>
      </div>
      <PriceFootnote checkedOn={prices.checkedOn} />
      <ListUpdated updatedAt={data?.updatedAt} />
    </div>
  );
}
