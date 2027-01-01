// The list in the formats that other software already reads.
import { clean } from "./facts.ts";
import { type Server } from "./servers.ts";
import type { Latest } from "./store.ts";

/** Reverse-domain names, as the MCP Registry uses: io.github.owner/id for code on GitHub, otherwise the host backwards. */
export function registryName(s: Server): string {
  const space = s.repo ? `io.github.${s.repo.split("/")[0]}` : new URL(s.endpoint!).hostname.split(".").reverse().join(".");
  return `${space}/${s.id}`;
}

/** The answer that GET /v0.1/servers gives in the MCP Registry, so an app that reads the registry can read this. */
export function registryList(servers: Server[], latest: Latest, page: (s: Server) => string): object {
  return {
    servers: servers.map((s) => {
      const { check, github } = latest.servers[s.id] ?? {};
      const packages = [s.npm && ["npm", s.npm], s.pypi && ["pypi", s.pypi]].filter((p) => Array.isArray(p))
        .map(([registryType, identifier]) => ({ registryType, identifier, transport: { type: "stdio" } }));
      return {
        server: {
          $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
          name: registryName(s),
          title: s.name,
          description: clean(s.summary, 99),
          version: (check?.version ?? github?.release?.name ?? "0.0.0").replace(/^v(?=\d)/, "").slice(0, 100),
          websiteUrl: page(s),
          ...(s.repo && { repository: { url: `https://github.com/${s.repo}`, source: "github" } }),
          ...(packages.length && { packages }),
          ...(s.endpoint && { remotes: [{ type: "streamable-http", url: s.endpoint }] }),
        },
        _meta: {
          "io.github.ikechukwuifeanyi/motor-park": {
            countries: s.countries, purpose: s.purpose, official: s.official, money: s.money, ...(s.moneyNote && { moneyNote: s.moneyNote }),
            ...(check && { today: check.state }),
          },
        },
      };
    }),
    metadata: { count: servers.length },
  };
}

/** A plugin marketplace for Claude Code, with one plugin for each hosted server. Nothing connects until a person installs it. */
export function marketplace(servers: Server[]): object {
  return {
    name: "motor-park",
    description: "African MCP servers that run online. Install only the ones you need.",
    owner: { name: "Ifeanyi Ikechukwu" },
    plugins: servers.filter((s) => s.endpoint).map((s) => ({
      name: s.id,
      // The folder is empty: everything the plugin needs is in this entry.
      source: "./plugins/hosted",
      description: `${s.summary}${s.money === "moves" ? ` Take care: ${s.moneyNote}` : ""}`,
      category: s.purpose,
      homepage: s.repo ? `https://github.com/${s.repo}` : s.website,
      mcpServers: { [s.id]: { type: "http", url: s.endpoint } },
    })),
  };
}
