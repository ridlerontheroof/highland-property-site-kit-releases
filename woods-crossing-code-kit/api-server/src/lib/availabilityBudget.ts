import { logger } from "./logger";

/**
 * Time limits for one availability refresh, in milliseconds. Each upstream
 * surface has its own limit, so a stall on the public listings or on one
 * photo page cannot use up the time the vacancy report needs.
 */
export const AVAILABILITY_BUDGET = {
  overall: 60_000,
  vacancy: 30_000,
  posting: 10_000,
  enrichment: 15_000,
  detail: 5_000,
} as const;

export type AvailabilityStage = "overall" | "vacancy" | "directory" | "listings" | "enrichment" | "detail";

export type AvailabilityFailure = "timeout" | "http" | "payload" | "network";

/** A coarse reason that is safe to log. Upstream messages can hold URLs or response text. */
export function failureCategory(error: unknown): AvailabilityFailure {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  if (/timeout|abort/i.test(text)) return "timeout";
  if (/status \d{3}/i.test(text)) return "http";
  if (/invalid|incomplete|unexpected|unavailable/i.test(text)) return "payload";
  return "network";
}

/**
 * Run one stage with a deadline that covers headers and body, even when the
 * transport ignores the abort signal. Only the stage, its duration and a
 * coarse failure category are logged: never URLs, credentials or bodies.
 */
export async function availabilityStage<T>(
  stage: AvailabilityStage,
  ms: number,
  parent: AbortSignal | undefined,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const startedAt = Date.now();
  const onParentAbort = () => controller.abort(parent?.reason);
  parent?.addEventListener("abort", onParentAbort, { once: true });
  if (parent?.aborted) onParentAbort();
  const timer = setTimeout(() => controller.abort(new Error(`Availability ${stage} timeout`)), ms);
  let onAbort: () => void = () => {};
  try {
    controller.signal.throwIfAborted();
    const stopped = new Promise<never>((_, reject) => {
      onAbort = () => reject(controller.signal.reason);
      controller.signal.addEventListener("abort", onAbort, { once: true });
    });
    const value = await Promise.race([work(controller.signal), stopped]);
    logger.info({ stage, durationMs: Date.now() - startedAt, outcome: "success" }, "Availability upstream stage");
    return value;
  } catch (error) {
    logger.warn(
      { stage, durationMs: Date.now() - startedAt, outcome: "failure", category: failureCategory(error) },
      "Availability upstream stage",
    );
    throw error;
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener("abort", onParentAbort);
    controller.signal.removeEventListener("abort", onAbort);
    controller.abort();
  }
}
