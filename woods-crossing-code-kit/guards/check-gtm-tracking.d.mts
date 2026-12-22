export const EXIT: { ok: 0; failed: 1; unknown: 2 };
export function checkGtmTracking(options: {
  containerId?: string;
  measurementId?: string;
  fetchImpl?: () => Promise<Response>;
  wait?: (ms: number) => Promise<void>;
}): Promise<{ code: 0 | 1 | 2; message: string }>;
