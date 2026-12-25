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

/** The apartment and campaign a lead came with, so a retried email still says them. */
export async function saveLeadDetails(leadId: number, details: { unit: string | null; source: string | null }): Promise<void> {
  if (!details.unit && !details.source) return;
  await insertIfNew(sql`INSERT INTO lead_details (lead_id, unit, source) VALUES (${leadId}, ${details.unit}, ${details.source})`);
}

export async function leadDetails(leadId: number): Promise<{ unit: string | null; source: string | null }> {
  try {
    const result = await db.execute(sql`SELECT unit, source FROM lead_details WHERE lead_id = ${leadId}`);
    return (result.rows[0] as { unit: string | null; source: string | null } | undefined) ?? { unit: null, source: null };
  } catch {
    return { unit: null, source: null };
  }
}
