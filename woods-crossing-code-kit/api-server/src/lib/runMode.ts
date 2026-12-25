/**
 * Is this the published site, or a preview or test run (KP-51)?
 *
 * Only a published, production, non-preview site sends email and alerts or
 * writes to AppFolio. Every other run holds them, unless it is pointed at a
 * stand-in on this computer. Config only, no imports.
 */
type Env = Record<string, string | undefined>;

export function liveRun(env: Env = process.env): boolean {
  return env.REPLIT_DEPLOYMENT === "1" && env.NODE_ENV === "production" &&
    env.SITE_MODE !== "preview" && env.KIT_ACCEPTANCE_MODE !== "1" && env.KIT_TEST_RUN !== "1";
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** A stand-in address is honoured only when it is on this computer. */
export function localStandIn(value: string | undefined): URL | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.includes("://") ? value : `smtp://${value}`);
    return LOOPBACK.has(url.hostname) && url.port ? url : null;
  } catch {
    return null;
  }
}

export type MailRoute = { kind: "live" } | { kind: "stand-in"; host: string; port: number } | { kind: "held" };

export function mailRoute(env: Env = process.env): MailRoute {
  if (liveRun(env)) return { kind: "live" };
  const standIn = localStandIn(env.MAIL_STANDIN_SMTP);
  return standIn ? { kind: "stand-in", host: standIn.hostname.replace(/^\[|\]$/g, ""), port: Number(standIn.port) } : { kind: "held" };
}

let ownerTestBooking = false;
/** Set only by the owner-run single test booking command. */
export function allowOwnerTestBooking(): void {
  ownerTestBooking = true;
}

export function appfolioWritesAllowed(env: Env = process.env): boolean {
  return liveRun(env) || ownerTestBooking || localStandIn(env.APPFOLIO_STANDIN) !== null;
}

export function assertAppfolioWritesAllowed(): void {
  if (!appfolioWritesAllowed()) throw new Error("AppFolio writes are held: this is a preview or test run");
}

/** The AppFolio listings site, or the local stand-in of a preview or test run. */
export function listingsBase(database: string, env: Env = process.env): string {
  const standIn = liveRun(env) ? null : localStandIn(env.APPFOLIO_STANDIN);
  return standIn ? `${standIn.origin}/listings` : `https://${database}.appfolio.com/listings`;
}
