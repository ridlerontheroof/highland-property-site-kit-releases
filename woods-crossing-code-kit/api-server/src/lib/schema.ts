import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

const folder = resolve(import.meta.dirname, "../../../packages/db/migrations");

/** Every migration only creates what is missing, so it is safe at each start. */
export async function ensureSchema(): Promise<void> {
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".sql")).sort()) {
    for (const statement of readFileSync(resolve(folder, file), "utf8").split(";").map((text) => text.trim()).filter(Boolean)) {
      await db.execute(sql.raw(statement));
    }
  }
}
