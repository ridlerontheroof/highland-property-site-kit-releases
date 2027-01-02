/**
 * Keeps one list current from visits, never from a timer (owner decision,
 * 2026-12-25). An autoscale site has its full processing power only while it
 * handles a request, so work between visits is starved and times out.
 *
 * The last good list is kept in the database, so it survives a restart or a
 * sleep. A lease there lets only one server refresh at a time. A failed read
 * changes nothing: the last good list stays. Without a database, or when it
 * cannot be reached, each server does the same for itself in memory.
 *
 * A list that lost most of what it had may be a wrong answer. `hold` says so,
 * and then the list before it stays until a second read says the same (owner
 * decision, 2026-12-27). Its age keeps counting, so it is never shown longer
 * than any other list.
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

export interface Kept<T> { data: T; fetchedAt: number }

/** Why a refresh did not run here: another server has it, or one was just tried. */
export class RefreshNotDue extends Error {}

export interface KeeperOptions<T> {
  /** Reads the source. Throws when it cannot, and never answers with an empty list for a failure. */
  read(previous: T | null): Promise<T>;
  decode(text: string): T | null;
  encode(data: T): string;
  /** A list younger than this needs no look at the database or the source. */
  freshMs: number;
  /** A list this old or older means visitors could soon lose it. */
  warnMs: number;
  /** No server tries the source again sooner than this. */
  retryMs: number;
  /** How long one server's claim to refresh lasts if it never reports back. */
  leaseMs: number;
  alerts: {
    atRisk(info: { failures: number; listUpdatedAt: string | null }): Promise<void>;
    recovered(info: { listUpdatedAt: string }): Promise<void>;
  };
  warn(info: object, message: string): void;
  onNew?(previous: T | null, next: T): void;
  /** True when `next` must be read twice before it replaces `previous`. */
  hold?(previous: T, next: T): boolean;
}

const DB_WAIT_MS = 1000;
const ROW = "list";
/** This row exists while a held list waits for its second read. */
const HELD_ROW = "held";

/** A database that hangs must not hold up a visitor. */
async function soon<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("database timeout")), DB_WAIT_MS); })]);
  } finally {
    clearTimeout(timer);
  }
}

const shared = () => Boolean(process.env.DATABASE_URL?.trim());

export function createListKeeper<T>(options: KeeperOptions<T>) {
  const owner = randomUUID();
  let kept: Kept<T> | null = null;
  let inflight: Promise<void> | null = null;
  let local = { attemptedAt: 0, failures: 0, alerted: false, held: false };

  /** Takes over a newer list that another server, or this one before a restart, saved. */
  async function sync(maxAgeMs = options.freshMs): Promise<void> {
    if (!shared() || (kept && Date.now() - kept.fetchedAt < maxAgeMs)) return;
    try {
      const result = await soon(db.execute(sql`SELECT payload, fetched_at FROM availability_list WHERE key = ${ROW}`));
      const row = result.rows[0] as { payload?: string | null; fetched_at?: string | Date | null } | undefined;
      if (!row?.payload || !row.fetched_at) return;
      const fetchedAt = new Date(row.fetched_at).getTime();
      if (fetchedAt <= (kept?.fetchedAt ?? 0) || fetchedAt > Date.now()) return;
      const data = options.decode(row.payload);
      if (data) kept = { data, fetchedAt };
    } catch (err) {
      options.warn({ err }, "The saved list could not be read");
    }
  }

  /** True when this server may refresh now; null when the database cannot say. */
  async function claim(now: number, minAgeMs: number): Promise<boolean | null> {
    if (!shared()) return null;
    try {
      await soon(db.execute(sql`INSERT INTO availability_list (key) VALUES (${ROW}) ON CONFLICT (key) DO NOTHING`));
      const result = await soon(db.execute(sql`
        UPDATE availability_list SET lease_until = ${new Date(now + options.leaseMs)}, lease_owner = ${owner}, attempted_at = ${new Date(now)}
        WHERE key = ${ROW}
          AND (lease_until IS NULL OR lease_until < ${new Date(now)})
          AND (attempted_at IS NULL OR attempted_at <= ${new Date(now - options.retryMs)})
          AND (fetched_at IS NULL OR fetched_at <= ${new Date(now - minAgeMs)})
        RETURNING key`));
      return result.rows.length > 0;
    } catch (err) {
      options.warn({ err }, "The shared refresh claim failed; refreshing on this server alone");
      return null;
    }
  }

  /** At least two failures in a row, and the list could soon be lost: one message for the incident. */
  async function failed(distributed: boolean): Promise<void> {
    let failures = ++local.failures;
    if (distributed) {
      try {
        const result = await soon(db.execute(sql`UPDATE availability_list SET failures = failures + 1, lease_until = NULL WHERE key = ${ROW} AND lease_owner = ${owner} RETURNING failures`));
        const row = result.rows[0] as { failures?: number } | undefined;
        if (row) failures = Number(row.failures);
      } catch (err) {
        options.warn({ err }, "A failed refresh could not be recorded");
      }
    }
    if (failures < 2 || (kept && Date.now() - kept.fetchedAt < options.warnMs)) return;
    if (!(await mark(distributed))) return;
    try {
      await options.alerts.atRisk({ failures, listUpdatedAt: kept ? new Date(kept.fetchedAt).toISOString() : null });
    } catch (err) {
      options.warn({ err }, "The list alert could not be sent; the next failure tries again");
      await clear(distributed);
    }
  }

  async function mark(distributed: boolean): Promise<boolean> {
    if (distributed) {
      try {
        const result = await soon(db.execute(sql`UPDATE availability_list SET alerted_at = ${new Date()} WHERE key = ${ROW} AND alerted_at IS NULL RETURNING key`));
        const won = result.rows.length > 0;
        local.alerted ||= won;
        return won;
      } catch (err) {
        options.warn({ err }, "The list alert could not be claimed");
      }
    }
    if (local.alerted) return false;
    local.alerted = true;
    return true;
  }

  /** True when there was an open incident and this call closed it. */
  async function clear(distributed: boolean): Promise<boolean> {
    const mine = local.alerted;
    local.alerted = false;
    if (!distributed) return mine;
    try {
      const result = await soon(db.execute(sql`UPDATE availability_list SET alerted_at = NULL WHERE key = ${ROW} AND alerted_at IS NOT NULL RETURNING key`));
      return result.rows.length > 0;
    } catch (err) {
      options.warn({ err }, "The list incident could not be closed");
      return mine;
    }
  }

  /** Ends a wait for a second read. True when there was one. */
  async function endHold(distributed: boolean): Promise<boolean> {
    const mine = local.held;
    local.held = false;
    if (!distributed) return mine;
    try {
      return (await soon(db.execute(sql`DELETE FROM availability_list WHERE key = ${HELD_ROW} RETURNING key`))).rows.length > 0;
    } catch (err) {
      options.warn({ err }, "The held list could not be looked up");
      return mine;
    }
  }

  async function startHold(distributed: boolean): Promise<void> {
    local.held = true;
    local.failures = 0;
    options.warn({}, "Most of the list was gone at once; the earlier list stays until a second read says the same");
    if (!distributed) return;
    try {
      await soon(db.execute(sql`INSERT INTO availability_list (key, attempted_at) VALUES (${HELD_ROW}, ${new Date()}) ON CONFLICT (key) DO NOTHING`));
      await soon(db.execute(sql`UPDATE availability_list SET failures = 0, lease_until = NULL WHERE key = ${ROW} AND lease_owner = ${owner}`));
    } catch (err) {
      options.warn({ err }, "The held list could not be recorded");
    }
  }

  async function run(minAgeMs: number): Promise<void> {
    const now = Date.now();
    const claimed = await claim(now, minAgeMs);
    if (claimed === false) throw new RefreshNotDue("another server is refreshing, or one was just tried");
    if (claimed === null) {
      if (now - local.attemptedAt < options.retryMs) throw new RefreshNotDue("a refresh was just tried");
    }
    local.attemptedAt = now;
    const distributed = claimed === true;
    const previous = kept?.data ?? null;
    let data: T;
    try {
      data = await options.read(previous);
    } catch (err) {
      await failed(distributed);
      throw err;
    }
    const secondRead = await endHold(distributed);
    if (previous && !secondRead && options.hold?.(previous, data)) return startHold(distributed);
    // Dated from when the read began, so its age is never understated.
    kept = { data, fetchedAt: now };
    local.failures = 0;
    if (distributed) {
      try {
        await soon(db.execute(sql`
          UPDATE availability_list SET payload = ${options.encode(data)}, fetched_at = ${new Date(now)}, failures = 0, lease_until = NULL
          WHERE key = ${ROW} AND (fetched_at IS NULL OR fetched_at < ${new Date(now)})`));
      } catch (err) {
        options.warn({ err }, "The list could not be saved");
      }
    }
    if (await clear(distributed)) {
      await options.alerts.recovered({ listUpdatedAt: new Date(now).toISOString() }).catch((err) => options.warn({ err }, "The recovery message could not be sent"));
    }
    options.onNew?.(previous, data);
  }

  return {
    kept: () => kept,
    /** A list shipped with the build, used until something newer is found. */
    seed(data: T, fetchedAt: number): void { kept = { data, fetchedAt }; },
    sync,
    /** One refresh at a time. Rejects when the read fails or the refresh is not due here. */
    refresh(minAgeMs = options.freshMs): Promise<void> {
      inflight ??= run(minAgeMs).finally(() => { inflight = null; });
      return inflight;
    },
    /**
     * Refreshes and waits at most `ms`. When another server has the refresh,
     * waits for what it saves. "late" leaves the refresh running.
     */
    async refreshWithin(ms: number, minAgeMs = options.freshMs): Promise<"done" | "late" | "failed"> {
      const before = kept?.fetchedAt ?? 0;
      const until = Date.now() + ms;
      let timer: NodeJS.Timeout | undefined;
      const late = new Promise<"late">((resolve) => { timer = setTimeout(() => resolve("late"), ms); });
      const work = this.refresh(minAgeMs).then(() => "done" as const, async (error) => {
        if (!(error instanceof RefreshNotDue)) return "failed" as const;
        for (let waited = 0; waited < ms; waited += 250) {
          await sync(0);
          if ((kept?.fetchedAt ?? 0) > before) return "done" as const;
          if (!(await busy()) || Date.now() > until) break;
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        return "failed" as const;
      });
      try {
        return await Promise.race([work, late]);
      } finally {
        clearTimeout(timer);
      }
    },
    resetForTests(): void {
      kept = null;
      inflight = null;
      local = { attemptedAt: 0, failures: 0, alerted: false, held: false };
    },
  };

  async function busy(): Promise<boolean> {
    if (!shared()) return false;
    try {
      const result = await soon(db.execute(sql`SELECT key FROM availability_list WHERE key = ${ROW} AND lease_until > ${new Date()}`));
      return result.rows.length > 0;
    } catch {
      return false;
    }
  }
}
