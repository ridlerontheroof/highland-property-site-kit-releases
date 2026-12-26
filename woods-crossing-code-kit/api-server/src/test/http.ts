/** node:http, because global fetch is the mocked upstream. */
import { once } from "node:events";
import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export function client(server: Server) {
  return async (path: string, body?: object | string, headers: Record<string, string> = {}): Promise<{ status: number; body: any }> => {
    if (!server.listening) await once(server, "listening");
    return new Promise((resolve, reject) => {
      const req = request({ port: (server.address() as AddressInfo).port, path, method: body ? "POST" : "GET", headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers } }, (res) => {
        let text = "";
        res.on("data", (chunk) => { text += chunk; });
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body: !text || text.startsWith("<") ? text : JSON.parse(text) }));
      }).on("error", reject);
      req.end(typeof body === "string" ? body : body ? JSON.stringify(body) : undefined);
    });
  };
}
