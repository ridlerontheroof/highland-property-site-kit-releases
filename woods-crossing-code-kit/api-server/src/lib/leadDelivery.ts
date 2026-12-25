import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { insertIfNew } from "./insertIfNew";

export async function markAcceptedByAppFolio(leadId: number): Promise<void> {
  await insertIfNew(sql`INSERT INTO lead_appfolio (lead_id) VALUES (${leadId})`);
}

/** Leads that reached neither the leasing inbox nor AppFolio. */
export async function leadDeliveryHealth(now = Date.now()): Promise<{ status: "ok" | "attention" | "unknown"; undelivered: number | null }> {
  if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "test") return { status: "unknown", undelivered: null };
  try {
    const result = await db.execute(sql`
      SELECT count(*) AS undelivered FROM leads l LEFT JOIN lead_appfolio a ON a.lead_id = l.id
      WHERE l.notified_at IS NULL AND a.lead_id IS NULL AND l.created_at < ${new Date(now - 2 * 60_000)}`);
    const undelivered = Number((result.rows[0] as { undelivered: string | number }).undelivered);
    return { status: undelivered ? "attention" : "ok", undelivered };
  } catch {
    return { status: "unknown", undelivered: null };
  }
}
