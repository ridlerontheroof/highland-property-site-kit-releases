/** An in-memory database with the kit's own migrations. */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { newDb } from "pg-mem";
import { configureDatabaseForTests } from "@workspace/db";

export async function testDatabase() {
  const memory = newDb();
  const folder = resolve(import.meta.dirname, "../../../packages/db/migrations");
  for (const file of readdirSync(folder).sort()) memory.public.none(readFileSync(resolve(folder, file), "utf8"));
  const { Pool } = memory.adapters.createPg();
  const pool = new Pool();
  configureDatabaseForTests({
    async query(query: any, values?: unknown[]) {
      if (typeof query !== "object") return pool.query(query, values);
      const { types: _types, rowMode, ...rest } = query;
      const result = await pool.query(rest, values);
      if (rowMode === "array") result.rows = result.rows.map((row: object) => Object.values(row));
      return result;
    },
  });
  return { rows: async (table: string): Promise<any[]> => (await pool.query(`SELECT * FROM ${table}`)).rows, run: (text: string) => pool.query(text),
    /** Every later statement fails, as when the database goes away. */
    breakAll: async () => { configureDatabaseForTests({ query: async () => { throw new Error("database down"); } }); },
  };
}
