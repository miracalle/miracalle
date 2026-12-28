import { createServer, type IncomingMessage } from "node:http";
import { handle } from "./http.ts";
import { storage, providers } from "./local.ts";

function requestFor(message: IncomingMessage) {
  const headers = new Headers();
  for (const name of ["authorization", "content-type", "x-miracalle-upload"] as const) {
    const value = message.headers[name];
    if (typeof value === "string") headers.set(name, value);
  }
  const init: RequestInit & { duplex?: "half" } = {
    method: message.method === "HEAD" ? "GET" : message.method,
    headers,
  };
  if (message.method === "POST") {
    // A rejected upload still needs its HTTP error response before closing the socket.
    init.body = ReadableStream.from(message.iterator({ destroyOnReturn: false }));
    init.duplex = "half";
  }
  return new Request("http://127.0.0.1" + message.url, init);
}

export function createApiServer(store = storage(), verifiers = providers) {
  return createServer({ headersTimeout: 8_000, requestTimeout: 25_000, maxHeaderSize: 8192 }, async (req, res) => {
    const error = (status: number) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        Connection: "close",
      });
      res.end(JSON.stringify({ error: "No disponible." }));
    };
    try {
      if (!req.url?.startsWith("/") || !["GET", "POST", "DELETE", "HEAD"].includes(req.method ?? "")) return error(404);
      const result = await handle(requestFor(req), store, verifiers);
      const data = new Uint8Array(await result.arrayBuffer());
      if (!req.complete) res.setHeader("Connection", "close");
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(req.method === "HEAD" ? undefined : data);
    } catch {
      if (!res.headersSent) error(500);
      else res.destroy();
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 3215);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Puerto inválido.");
  createApiServer().listen(port, "127.0.0.1", () => console.log(`Miracalle API · http://127.0.0.1:${port}/v1/estado`));
}
