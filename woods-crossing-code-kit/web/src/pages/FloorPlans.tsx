import { Link } from "wouter";
import { FloorPlanImage } from "../components/FloorPlanImage";
import { PageHeader } from "../components/PageHeader";
import { PriceFootnote, pricesFor, StartingPrice } from "../components/Prices";
import { RentDisclosure } from "../components/RentDisclosure";
import { ListUpdated, ScreeningNotice, UnitList } from "../components/UnitList";
import { verifiedContent } from "../data/generated";
import { unitsForPlan, useAvailability } from "../lib/availability";
import { planPath, planSize } from "../lib/format";

export default function FloorPlans() {
  const { data, isLoading, error } = useAvailability();
  const prices = pricesFor(verifiedContent.floorPlans, data);
  return (
    <div className="py-24 px-4 md:px-8 max-w-7xl mx-auto w-full">
      <PageHeader title="Floor Plans">Compare layouts. Listed homes appear next to their floor plan.</PageHeader>
      <ScreeningNotice />
      <div className="space-y-24" data-empty-section={verifiedContent.floorPlans.length === 0 || undefined}>
        {verifiedContent.floorPlans.map((plan) => (
          <section key={plan.id} className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <FloorPlanImage plan={plan} />
              <div>
                <h2 className="text-3xl font-serif mb-2"><Link href={planPath(plan)} className="hover:text-primary transition-colors">{plan.name}</Link></h2>
                <p className="text-muted-foreground text-lg">{planSize(plan)}</p>
                <StartingPrice price={prices.plans[plan.id]} />
              </div>
            </div>
            <div className="lg:col-span-7 border rounded-sm overflow-hidden bg-card">
              <div className="bg-secondary/30 px-6 py-4 border-b">
                <h3 className="font-medium">Live Availability</h3>
                <RentDisclosure beds={plan.beds} />
              </div>
              <UnitList units={unitsForPlan(data?.units, plan)} isLoading={isLoading} error={error} emptyText="No homes with this floor plan are listed right now." />
            </div>
          </section>
        ))}
      </div>
      <PriceFootnote checkedOn={prices.checkedOn} />
      <ListUpdated updatedAt={data?.updatedAt} />
    </div>
  );
}
