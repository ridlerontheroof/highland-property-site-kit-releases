import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { insertIfNew } from "./insertIfNew";

/** One-way facts about this site, kept in the database. */
export type SiteFlag = "first-listing" | "test-booking";

/** True when this call set the flag, false when it was already set. */
export function claimFlag(key: SiteFlag): Promise<boolean> {
  return insertIfNew(sql`INSERT INTO site_flags (key) VALUES (${key})`);
}

export async function hasFlag(key: SiteFlag): Promise<boolean> {
  const result = await db.execute(sql`SELECT key FROM site_flags WHERE key = ${key}`);
  return result.rows.length > 0;
}
