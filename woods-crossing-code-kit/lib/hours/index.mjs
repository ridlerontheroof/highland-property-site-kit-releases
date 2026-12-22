/**
 * One source for office and tour hours (KP-34): `nap.hours` in the property
 * config. Every page, legal text, AI file and tour form reads it from here.
 */
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function formatTime(value) {
  const [hours, minutes] = value.split(":");
  const hour = Number(hours);
  return `${hour % 12 || 12}${minutes === "00" ? "" : `:${minutes}`} ${hour >= 12 ? "PM" : "AM"}`;
}

function formatDays(days) {
  const at = days.map((day) => DAYS.indexOf(day));
  const consecutive = at.every((position, index) => index === 0 || position === at[index - 1] + 1);
  return days.length > 2 && consecutive ? `${days[0]} to ${days.at(-1)}` : days.join(", ");
}

export function hoursErrors(hours) {
  if (hours === undefined) return [];
  if (!Array.isArray(hours) || hours.length === 0) return ["nap.hours must be a non-empty list, or be left out"];
  const errors = [], seen = new Set();
  hours.forEach((entry, index) => {
    const label = `nap.hours[${index}]`;
    if (!Array.isArray(entry?.days) || entry.days.length === 0 || entry.days.some((day) => !DAYS.includes(day))) return errors.push(`${label}.days must list full weekday names`);
    for (const day of entry.days) seen.has(day) ? errors.push(`${label} repeats ${day}`) : seen.add(day);
    if (!TIME.test(entry.opens ?? "") || !TIME.test(entry.closes ?? "")) errors.push(`${label} needs opens and closes as HH:MM in 24-hour time`);
    else if (entry.opens >= entry.closes) errors.push(`${label} opens at or after it closes`);
  });
  return errors;
}

/** "Monday to Friday, 9 AM to 5 PM; Saturday, 10 AM to 4 PM", or null when no hours are confirmed. */
export function formatHours(hours) {
  if (!hours?.length) return null;
  return hours.map((entry) => `${formatDays(entry.days)}, ${formatTime(entry.opens)} to ${formatTime(entry.closes)}`).join("; ");
}

/** Hours for the page. `facts.officeHours` is free text for a property that has no structured hours yet. */
export const officeHoursText = ({ config, content }) => formatHours(config.nap?.hours) ?? content.facts?.officeHours ?? null;

export function openingHoursJsonLd(hours) {
  return hours?.map((entry) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: entry.days, opens: entry.opens, closes: entry.closes }));
}
