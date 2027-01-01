import assert from "node:assert/strict";
import { test } from "node:test";
import { isPrivate, post } from "../src/http.ts";
import { inspect } from "../src/mcp.ts";
import { start, TOOLS, type Style } from "./fake-server.ts";

async function withServer<T>(style: Style, job: (server: { url: string; seen: string[] }) => Promise<T>): Promise<T> {
  const server = await start(style);
  try {
    return await job(server);
  } finally {
    await server.stop();
  }
}
const look = (url: string) => inspect(url, { local: true, timeoutMs: 1_500 });

for (const [style, protocol] of [
  ["modern", "2026-07-28"], ["moved", "2026-07-28"], ["legacy", "2025-06-18"], ["legacy-stream", "2025-06-18"],
  ["discover-sign-in", "2025-06-18"], ["silent-discover", "2025-06-18"],
] as const) {
  test(`reads every tool from a ${style} server`, () => withServer(style, async ({ url, seen }) => {
    const found = await look(url);
    assert.equal(found.state, "answered");
    if (found.state !== "answered") return;
    assert.equal(found.protocol, protocol);
    assert.deepEqual(found.tools.map((t) => t.name), TOOLS.map((t) => t.name));
    assert.ok(!seen.includes("tools/call"), "a tool was called");
  }));
}

test("says when a server asks for sign-in", () => withServer("sign-in", async ({ url }) => {
  assert.deepEqual(await look(url), { state: "sign-in" });
}));

test("says when the address is not an MCP server", () => withServer("not-mcp", async ({ url }) => {
  assert.deepEqual(await look(url), { state: "no-answer", reason: "the answer is not MCP" });
}));

test("gives up on a list that never ends", () => withServer("endless", async ({ url }) => {
  assert.deepEqual(await look(url), { state: "no-answer", reason: "the tool list never ends" });
}));

test("refuses private addresses, however they are written", async () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "not an address"]) {
    assert.equal(isPrivate(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "172.15.0.1", "2606:4700::1111"]) assert.equal(isPrivate(ip), false, ip);

  for (const url of ["https://127.0.0.1/mcp", "https://[::1]/mcp", "https://2130706433/mcp", "https://localhost/mcp"]) {
    await assert.rejects(post(url, {}, "{}"), /private address refused/, url);
  }
  await assert.rejects(post("http://example.com/mcp", {}, "{}"), /only https/);
});

test("stops an answer that is too large", () => withServer("legacy", async ({ url }) => {
  await assert.rejects(post(url, {}, JSON.stringify({ id: 1, method: "initialize" }), { local: true, maxBytes: 10 }), /too large/);
}));
