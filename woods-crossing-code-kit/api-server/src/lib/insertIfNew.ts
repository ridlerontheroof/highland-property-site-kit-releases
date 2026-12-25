import type { SQL } from "drizzle-orm";
import { db } from "@workspace/db";

const isDuplicate = (error: unknown): boolean => {
  const value = error as { code?: string; message?: string; cause?: unknown } | undefined;
  return Boolean(value) && (value!.code === "23505" || /duplicate key|unique constraint/i.test(value!.message ?? "") || isDuplicate(value!.cause));
};

/** Runs a plain INSERT. False when a row with that key is already there. */
export async function insertIfNew(statement: SQL): Promise<boolean> {
  try {
    await db.execute(statement);
    return true;
  } catch (error) {
    if (isDuplicate(error)) return false;
    throw error;
  }
}
