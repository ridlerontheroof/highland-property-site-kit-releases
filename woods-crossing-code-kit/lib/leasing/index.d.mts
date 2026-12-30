export interface ApplyTarget { kind: "unit" | "property" | "waitlist"; href: string; label: string; external: boolean }
export function resolveApply(options: { unitUrl?: string | null; applyUrl: string | null; contactPath: string }): ApplyTarget;
export function withLeadSource(href: string, source: string): string;
