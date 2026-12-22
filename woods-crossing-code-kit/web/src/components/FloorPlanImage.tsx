import type { FloorPlan } from "../data/siteTypes";

export function FloorPlanImage({ plan }: { plan: FloorPlan }) {
  return (
    <div className="aspect-[4/3] bg-background border flex items-center justify-center rounded-sm p-6">
      {plan.image
        ? <img src={plan.image} alt={`${plan.name} floor plan layout`} className="w-full h-full object-contain" />
        : <span className="font-serif text-3xl text-muted-foreground">{plan.name}</span>}
    </div>
  );
}
