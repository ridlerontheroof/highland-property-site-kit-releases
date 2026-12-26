import { useEffect } from "react";
import { useLocation } from "wouter";
import { apiBase } from "./availability";

/**
 * A visit, not a timer, keeps prices current. The server keeps this request open
 * while a due refresh runs; nothing on the page waits for it.
 */
export function useVisitRefresh(): void {
  const [location] = useLocation();
  useEffect(() => {
    void fetch(`${apiBase}/api/availability/refresh`, { method: "POST", keepalive: true }).catch(() => {});
  }, [location]);
}
