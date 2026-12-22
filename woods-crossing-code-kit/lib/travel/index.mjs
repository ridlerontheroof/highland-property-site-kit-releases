/** Travel times (KP-42). Nothing is shown without a source and the date it was measured. */
export const TRAVEL_MODES = Object.freeze({ walk: "walk", transit: "by transit", bike: "by bike", drive: "drive" });
export const TRAVEL_STALE_DAYS = 180;
const NEARBY_MINUTES = 20;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function travelErrors(facts = [], today) {
  const errors = [], ids = new Set();
  for (const fact of facts) {
    const label = `travel fact ${fact.id}`;
    if (ids.has(fact.id)) errors.push(`${label} is listed twice`);
    ids.add(fact.id);
    if (!TRAVEL_MODES[fact.mode]) errors.push(`${label} has an unknown mode`);
    if (!(fact.minutes > 0)) errors.push(`${label} needs minutes`);
    if (!fact.source?.trim()) errors.push(`${label} needs a source`);
    if (!ISO_DATE.test(fact.measuredOn ?? "") || fact.measuredOn > today) errors.push(`${label} needs the date it was measured, not in the future`);
  }
  return errors;
}

export const travelWarnings = (facts = [], today) => facts
  .map((fact) => [fact, Math.floor((Date.parse(today) - Date.parse(fact.measuredOn)) / 86_400_000)])
  .filter(([, age]) => age > TRAVEL_STALE_DAYS)
  .map(([fact, age]) => `travel fact ${fact.id} was measured ${age} days ago; measure it again`);

export const travelTime = (fact) => `${fact.minutes} min ${TRAVEL_MODES[fact.mode]}${fact.distance ? ` (${fact.distance})` : ""}`;

export function buildTravel(content) {
  const facts = (content.travelFacts ?? []).map((fact) => ({ ...fact, time: travelTime(fact) }));
  if (!facts.length) return null;
  return {
    facts,
    transit: facts.filter((fact) => fact.category === "transit"),
    nearby: facts.filter((fact) => fact.category !== "transit" && fact.mode === "walk" && fact.minutes <= NEARBY_MINUTES).sort((a, b) => a.minutes - b.minutes),
  };
}
