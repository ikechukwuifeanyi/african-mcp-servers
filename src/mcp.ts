// Asks an MCP server which tools it offers. It never calls a tool.
// Servers from 2026-07-28 answer each request on its own. Older ones need a handshake first. This speaks both.
// https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
import { performance } from "node:perf_hooks";
import { post, type Reply, type SendOptions } from "./http.ts";

const MODERN = "2026-07-28";
const LEGACY = "2025-11-25";
const CLIENT = { name: "motor-park", version: "1.0.0" };
const MAX_PAGES = 20;

export interface Tool {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: unknown;
  annotations?: {
    title?: string;
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
}

export type Inspection =
  | { state: "answered"; ms: number; protocol: string; serverName?: string; serverVersion?: string; tools: Tool[] }
  | { state: "sign-in" }
  | { state: "no-answer"; reason: string };

interface Message {
  id?: unknown;
  result?: Record<string, unknown>;
  error?: { code?: number; message?: string; data?: { supported?: unknown } };
}

class NeedsSignIn extends Error {}

/** Connects, reads the tool list and measures how long the first answer took. */
export async function inspect(url: string, options: SendOptions & { headers?: Record<string, string> } = {}): Promise<Inspection> {
  try {
    return (await modern(url, options)) ?? (await legacy(url, options));
  } catch (error) {
    if (error instanceof NeedsSignIn) return { state: "sign-in" };
    return { state: "no-answer", reason: reasonFor(error) };
  }
}

/** Tries the current protocol. Returns undefined when the server is an older one. */
async function modern(url: string, options: SendOptions & { headers?: Record<string, string> }): Promise<Inspection | undefined> {
  const call = async (method: string, params: Record<string, unknown> = {}, timeoutMs = options.timeoutMs) => {
    const started = performance.now();
    const reply = await send(url, { "mcp-protocol-version": MODERN, "mcp-method": method }, {
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": MODERN,
          "io.modelcontextprotocol/clientInfo": CLIENT,
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }, { ...options, ...(timeoutMs ? { timeoutMs } : {}) });
    return { ms: performance.now() - started, reply, message: read(reply) };
  };
  // Older servers may ignore, refuse or ask for sign-in on a method they do not know. All of it means "try the older way".
  const found = await call("server/discover", {}, Math.min(options.timeoutMs ?? 15_000, 8_000)).catch(() => undefined);
  if (!found) return undefined;
  const versions = found.message?.result?.["supportedVersions"] ?? found.message?.error?.data?.supported;
  if (!Array.isArray(versions) || !versions.includes(MODERN)) return undefined;

  const meta = found.message?.result?.["_meta"] as Record<string, unknown> | undefined;
  const tools = await pages(async (params) => {
    const { reply, message } = await call("tools/list", params);
    return resultOf(reply, message);
  });
  return answered(found.ms, MODERN, meta?.["io.modelcontextprotocol/serverInfo"], tools);
}

async function legacy(url: string, options: SendOptions & { headers?: Record<string, string> }): Promise<Inspection> {
  const started = performance.now();
  const reply = await send(url, {}, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: LEGACY, capabilities: {}, clientInfo: CLIENT },
  }, options);
  const hello = resultOf(reply, read(reply));
  const ms = performance.now() - started;
  const protocol = typeof hello["protocolVersion"] === "string" ? hello["protocolVersion"] : LEGACY;
  const headers: Record<string, string> = { "mcp-protocol-version": protocol };
  const session = reply.headers["mcp-session-id"];
  if (typeof session === "string") headers["mcp-session-id"] = session;

  await send(url, headers, { jsonrpc: "2.0", method: "notifications/initialized" }, options).catch(() => undefined);
  const tools = await pages(async (params) => {
    const page = await send(url, headers, { jsonrpc: "2.0", id: 2, method: "tools/list", params }, options);
    return resultOf(page, read(page));
  });
  return answered(ms, protocol, hello["serverInfo"], tools);
}

function answered(ms: number, protocol: string, info: unknown, tools: Tool[]): Inspection {
  const { name, version } = (info ?? {}) as { name?: unknown; version?: unknown };
  return {
    state: "answered",
    ms: Math.round(ms),
    protocol,
    ...(typeof name === "string" ? { serverName: name } : {}),
    ...(typeof version === "string" ? { serverVersion: version } : {}),
    tools,
  };
}

async function pages(ask: (params: Record<string, unknown>) => Promise<Record<string, unknown>>): Promise<Tool[]> {
  const tools: Tool[] = [];
  let cursor: unknown;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await ask(cursor === undefined ? {} : { cursor });
    if (!Array.isArray(result["tools"])) throw new Error("the tool list is not a list");
    tools.push(...result["tools"].filter((t): t is Tool => typeof t?.name === "string"));
    cursor = result["nextCursor"];
    if (typeof cursor !== "string" || cursor === "") return tools;
  }
  throw new Error("the tool list never ends");
}

function send(url: string, headers: Record<string, string>, message: object, options: SendOptions & { headers?: Record<string, string> }): Promise<Reply> {
  return post(url, {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "user-agent": `${CLIENT.name}/${CLIENT.version}`,
    ...options.headers,
    ...headers,
  }, JSON.stringify(message), { ...options, enough: (body) => answerIn(events(body)) !== undefined });
}

/** The data of every finished event in a text/event-stream body. */
function events(body: string): string[] {
  return body.split(/\r?\n\r?\n/).slice(0, -1).map((event) =>
    event.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n"));
}

/** The first message that answers a request. Notifications may come before it. */
function answerIn(texts: string[]): Message | undefined {
  for (const text of texts) {
    try {
      const message = JSON.parse(text) as Message | null;
      if (message && (message.result || message.error)) return message;
    } catch {
      // Not JSON, so not an answer.
    }
  }
  return undefined;
}

function read(reply: Reply): Message | undefined {
  const type = String(reply.headers["content-type"] ?? "");
  return type.includes("text/event-stream") ? answerIn(events(`${reply.body}\n\n`)) : answerIn([reply.body]);
}

function resultOf(reply: Reply, message: Message | undefined): Record<string, unknown> {
  if (reply.status === 401) throw new NeedsSignIn();
  if (message?.result) return message.result;
  if (message?.error) throw new Error(`MCP error ${message.error.code ?? ""}`.trim());
  throw new Error(reply.status >= 400 ? `HTTP ${reply.status}` : "the answer is not MCP");
}

/** A short reason in fixed words. Text from the server itself is left out. */
function reasonFor(error: unknown): string {
  const { code, message } = error as { code?: string; message?: string };
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "the address does not exist";
  if (code === "ECONNREFUSED" || code === "ECONNRESET") return "the connection was refused";
  if (code?.startsWith("ERR_TLS") || code?.includes("CERT")) return "the security certificate is not valid";
  return message ?? "unknown";
}
