export const WEB_SERVER_HEADER: string;
export function fromWebServer(sent: unknown, key?: string): boolean;
export function webServerHeaders(key?: string): Record<string, string>;
