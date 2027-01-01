// Writes the files in this repository that are made from servers/: the list in README.md and the plugin marketplace.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bays, MONEY, ROOT, type Server } from "./servers.ts";
import { marketplace } from "./share.ts";
import { SITE } from "./site/build.ts";
import { write } from "./store.ts";

const START = "<!-- list: written by npm run list -->";
const END = "<!-- end of list -->";

const line = (s: Server): string => {
  const source = s.repo ? `[Code](https://github.com/${s.repo})` : `[Website](${s.website})`;
  return `| [${s.name}](${SITE}servers/${s.id}/)${s.official ? " (official)" : ""} | ${s.summary} | ${MONEY[s.money]} | ${source} |`;
};

export function listMarkdown(servers: Server[]): string {
  return bays(servers).map(([name, list]) =>
    `### ${name}\n\n| Server | What it does | Money | |\n| --- | --- | --- | --- |\n${list.map(line).join("\n")}\n`).join("\n");
}

export function updateReadme(servers: Server[], path = join(ROOT, "README.md")): void {
  const text = readFileSync(path, "utf8");
  const [from, to] = [text.indexOf(START), text.indexOf(END)];
  if (from < 0 || to < from) throw new Error("README.md has lost the markers around the list");
  writeFileSync(path, `${text.slice(0, from + START.length)}\n\n${listMarkdown(servers)}\n${text.slice(to)}`);
}

export const updateMarketplace = (servers: Server[]): void =>
  write(join(ROOT, ".claude-plugin", "marketplace.json"), `${JSON.stringify(marketplace(servers), null, 2)}\n`);
