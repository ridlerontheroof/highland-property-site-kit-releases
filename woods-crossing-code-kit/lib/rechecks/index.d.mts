export interface RecheckItem { what: string; checkedOn?: string }
export interface RecheckReminder { status: "soon" | "overdue" | "no-date"; dueOn: string | null; checkedOn: string | null; message: string }
export const REMIND_DAYS: number;
export function recheckItems(selected: { config: unknown; content: unknown }): RecheckItem[];
export function recheckReminders(items: RecheckItem[], today: string): RecheckReminder[];
