/** Closed dates and minimum notice are property data (KP-47). */
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

export function tourRuleErrors(scheduleTour) {
  const errors = [];
  const { closedDates, minimumNoticeHours } = scheduleTour ?? {};
  if (closedDates !== undefined && !(Array.isArray(closedDates) && closedDates.every((value) => isDate(value)))) errors.push("scheduleTour.closedDates must be a list of dates (YYYY-MM-DD)");
  if (minimumNoticeHours !== undefined && !(Number.isFinite(minimumNoticeHours) && minimumNoticeHours >= 0)) errors.push("scheduleTour.minimumNoticeHours must be a number of hours, 0 or more");
  return errors;
}
