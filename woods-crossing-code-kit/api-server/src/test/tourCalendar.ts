/** A stand-in for AppFolio's open-times address, as measured on 2026-12-25: four days from `start_date`, empty days listed, end date ignored. */
import { json } from "./appfolioMock";

export const key = (date: Date) => date.toISOString().slice(0, 10).replaceAll("-", "/");
export const addDays = (dayKey: string, count: number) => key(new Date(Date.parse(`${dayKey.replaceAll("/", "-")}T00:00:00Z`) + count * 86_400_000));

export interface Calendar {
  /** Times open on a date, as "HH:mm". */
  times(dayKey: string): string[];
  /** The last date AppFolio has anything for. */
  until: string;
  /** Days in one answer. */
  window?: number;
}

export function answer(url: string, calendar: Calendar): Response {
  const [month, day, year] = new URL(url).searchParams.get("start_date")!.split("/");
  const start = `${year}/${month}/${day}`;
  const dates = Array.from({ length: calendar.window ?? 4 }, (_, i) => addDays(start, i)).filter((date) => date <= calendar.until);
  return json({
    prospect_scheduled_showing_duration: 30,
    future_availabilities_exist: dates.length > 0 && dates.at(-1)! < calendar.until,
    availabilities_by_date: dates.map((date) => ({ date: date.replaceAll("/", "-"), timeslots: calendar.times(date).map((time) => ({ time: `${date} ${time}`, agent_id: 7 })) })),
  });
}
