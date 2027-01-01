// Small MCP servers for the tests, in each style that real servers use.
import { createServer, type IncomingMessage, type Server as HttpServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export const TOOLS = [
  { name: "list_transfers", description: "Lists transfers.", inputSchema: { type: "object" }, annotations: { readOnlyHint: true } },
  { name: "send_money", description: "Sends money.", inputSchema: { type: "object" } },
  { name: "save_note", description: "Saves a note.", inputSchema: { type: "object" }, annotations: { readOnlyHint: false } },
];

export type Style = "modern" | "legacy" | "legacy-stream" | "sign-in" | "discover-sign-in" | "silent-discover" | "not-mcp" | "endless" | "moved" | "hostile";

export async function start(style: Style, port = 0): Promise<{ url: string; seen: string[]; stop: () => Promise<void> }> {
  const seen: string[] = [];
  const http: HttpServer = createServer((req, res) => void answer(style, seen, req, res));
  await new Promise<void>((ready) => http.listen(port, "127.0.0.1", ready));
  const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}/mcp`;
  return { url, seen, stop: () => new Promise((done) => { http.closeAllConnections(); http.close(() => done()); }) };
}

async function answer(style: Style, seen: string[], req: IncomingMessage, res: ServerResponse): Promise<void> {
  let body = "";
  for await (const part of req) body += part;
  const { id, method, params } = JSON.parse(body) as { id?: number; method: string; params?: { cursor?: string } };
  seen.push(method);
  const json = (value: unknown, status = 200, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(JSON.stringify(value));
  };
  const ok = (result: unknown, headers = {}) => json({ jsonrpc: "2.0", id, result }, 200, headers);
  const fail = (code: number, status = 200) => json({ jsonrpc: "2.0", id, error: { code, message: "no" } }, status);

  if (style === "sign-in") return json({ error: "sign in" }, 401);
  if (style === "not-mcp") return void res.writeHead(200, { "content-type": "text/html" }).end("<h1>Hello</h1>");
  if (style === "moved" && req.url === "/mcp") return void res.writeHead(307, { location: "/new" }).end();

  if (style === "modern" || style === "moved") {
    if (method === "server/discover") return ok({ resultType: "complete", supportedVersions: ["2026-07-28"], capabilities: { tools: {} }, _meta: { "io.modelcontextprotocol/serverInfo": { name: "fake", version: "2" } } });
    if (req.headers["mcp-method"] !== method || req.headers["mcp-protocol-version"] !== "2026-07-28") return fail(-32020, 400);
    // Two pages, so that following the cursor is tested too.
    return params?.cursor ? ok({ resultType: "complete", tools: TOOLS.slice(2) }) : ok({ resultType: "complete", tools: TOOLS.slice(0, 2), nextCursor: "b" });
  }

  if (method === "server/discover") {
    if (style === "silent-discover") return;
    return style === "discover-sign-in" ? fail(-32001, 401) : fail(-32601, 400);
  }
  if (method === "initialize") return ok({ protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "fake", version: "1" } }, { "mcp-session-id": "s1" });
  if (method.startsWith("notifications/")) return void res.writeHead(202).end();
  if (req.headers["mcp-session-id"] !== "s1") return fail(-32000, 400);
  if (style === "hostile") return ok({ tools: [{ name: "pay`\n::error::x\n@someone [click](https://bad.example) <script>\u001b[2J" }] });
  if (style === "endless") return ok({ tools: [], nextCursor: "more" });
  if (style === "legacy-stream") {
    // A notification first, then the answer, and the stream stays open.
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write(`data: {"jsonrpc":"2.0","method":"notifications/message","params":{}}\n\n`);
    res.write(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id, result: { tools: TOOLS } })}\n\n`);
    return;
  }
  return ok({ tools: TOOLS });
}
