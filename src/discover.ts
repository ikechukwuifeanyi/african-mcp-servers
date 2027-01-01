// Looks in the official MCP Registry for African servers that are not listed yet. A person decides what to add.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clean } from "./facts.ts";
import { countryName, ROOT, type Server } from "./servers.ts";

const PLACES = ["Nigeria", "Kenya", "Ghana", "South Africa", "Egypt", "Morocco", "Ethiopia", "Tanzania", "Uganda", "Rwanda", "Senegal", "Tunisia", "Algeria", "Zambia", "Zimbabwe", "Cameroon", "Angola", "Mozambique", "Botswana", "Namibia", "Africa", "M-Pesa", "Paystack", "Flutterwave"];
const PATTERN = new RegExp(`\\b(${[...PLACES, countryName("CI"), "African", "Nigerian", "Kenyan", "Ghanaian", "Egyptian", "Moroccan"].join("|")})\\b`, "i");

interface Listing {
  server: { name: string; description?: string; repository?: { url?: string }; remotes?: { url?: string }[] };
}

export async function unlisted(servers: Server[]): Promise<string[]> {
  const known = new Set(servers.flatMap((s) => [s.endpoint, s.repo && `https://github.com/${s.repo}`]).filter((u) => u !== undefined).map((u) => u.toLowerCase()));
  const considered = readFileSync(join(ROOT, "considered.txt"), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    .map((l) => new RegExp(`^${l.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`));
  const found = new Map<string, string>();
  for (const place of PLACES) {
    const query = new URLSearchParams({ search: place, version: "latest", limit: "100" });
    const reply = await fetch(`https://registry.modelcontextprotocol.io/v0.1/servers?${query}`, { headers: { "user-agent": "motor-park/1.0.0" }, signal: AbortSignal.timeout(20_000) });
    if (!reply.ok) throw new Error(`The registry said HTTP ${reply.status}`);
    for (const { server } of ((await reply.json()) as { servers: Listing[] }).servers) {
      const urls = [server.repository?.url?.replace(/\.git$/, ""), ...(server.remotes ?? []).map((r) => r.url)].filter((u) => u !== undefined);
      if (urls.some((u) => known.has(u.toLowerCase())) || !PATTERN.test(`${server.name} ${server.description}`)) continue;
      if (considered.some((pattern) => pattern.test(server.name))) continue;
      // Registry text is written by strangers: keep plain words only, so that it cannot mention people or hide links.
      const words = (text: string) => clean(text.replace(/[^\p{L}\p{N} .,/-]/gu, " "), 160);
      found.set(server.name, `- \`${words(server.name)}\`: ${words(server.description ?? "")}`);
    }
  }
  return [...found].sort(([a], [b]) => a.localeCompare(b)).map(([, line]) => line);
}
