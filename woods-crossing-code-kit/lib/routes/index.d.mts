export interface SiteRoute { key?: string; path: string; label: string; kind: string }
export function buildRouteTable(input: { config: object; content: object }): SiteRoute[];
export function pagePaths(routes: SiteRoute[]): Record<string, string>;
