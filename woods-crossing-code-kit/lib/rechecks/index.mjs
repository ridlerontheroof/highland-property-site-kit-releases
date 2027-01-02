/**
 * Yearly rechecks (owner decision, 2026-12-27). Every fee and policy carries
 * the date it was last checked. 30 days before a year has passed, the owner is
 * reminded. It is a reminder only: nothing here stops a build or a launch.
 */
const DAY_MS = 86_400_000;
export const REMIND_DAYS = 30;

const time = (iso) => Date.parse(`${iso}T00:00:00Z`);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
/** A real calendar day, so "2030-02-31" is not one. */
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time(value)) && day(time(value)) === value;
const long = (iso) => new Date(time(iso)).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

/** February 29 is checked again on February 28. */
function yearLater(iso) {
  const next = `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;
  return isDay(next) ? next : next.replace(/29$/, "28");
}

/** What to check again, each with its own date or the date of the whole schedule. */
export function recheckItems({ config, content }) {
  const { fees, pets } = content, legal = config.legal ?? {};
  const charge = (fallback) => (item) => ({ what: item.label, checkedOn: item.checkedOn ?? fallback });
  return [
    ...(fees ? [
      ...[fees.monthly, fees.moveIn, fees.parkingStorage, fees.insurance?.items].flatMap((items) => items ?? []).map(charge(fees.confirmedOn)),
      { what: "Renter's insurance wording", checkedOn: fees.insurance?.checkedOn ?? fees.confirmedOn },
    ] : []),
    ...(pets ? [...(pets.fees ?? []).map(charge(fees?.confirmedOn)), { what: "Pet policy", checkedOn: pets.policyCheckedOn }] : []),
    { what: "Privacy policy, terms and accessibility statement", checkedOn: legal.checkedOn ?? legal.effectiveDate },
  ];
}

/** One reminder for everything that is due on the same day, and one for everything without a usable date. */
export function recheckReminders(items, today) {
  const groups = new Map();
  for (const { what, checkedOn } of items) {
    const known = isDay(checkedOn) && checkedOn <= today, dueOn = known ? yearLater(checkedOn) : null;
    if (known && time(today) < time(dueOn) - REMIND_DAYS * DAY_MS) continue;
    const group = groups.get(dueOn) ?? { status: !known ? "no-date" : today > dueOn ? "overdue" : "soon", dueOn, checkedOn: known ? checkedOn : null, what: [] };
    group.what.push(what);
    groups.set(dueOn, group);
  }
  return [...groups.values()].map(({ what, ...group }) => {
    const list = [...new Set(what)].join(", ");
    return { ...group, message: {
      soon: () => `check again by ${long(group.dueOn)} (last checked ${long(group.checkedOn)}): ${list}`,
      overdue: () => `yearly check overdue since ${long(group.dueOn)} (last checked ${long(group.checkedOn)}): ${list}`,
      "no-date": () => `no checked date, so no yearly reminder can be sent: ${list}`,
    }[group.status]() };
  });
}
