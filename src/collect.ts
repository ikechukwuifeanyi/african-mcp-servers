// The daily check: ask every hosted server for its tools, read the public numbers, and save what changed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { changesBetween, findingsIn, saved } from "./facts.ts";
import { inspect, type Inspection } from "./mcp.ts";
import type { Server } from "./servers.ts";
import { day, npmDays, pypiDays, repoFacts, starWeeks } from "./sources.ts";
import {
  DATA, readLatest, readTools, write, writeJson, type Checked, type Day, type Downloads, type Latest, type LoggedChange,
} from "./store.ts";

const note = (text: string) => console.error(text);

/** Runs a job for every item, a few at a time. One failure is noted and does not stop the others. */
async function each<T>(items: T[], limit: number, label: (item: T) => string, job: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: limit }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      try {
        await job(item);
      } catch (error) {
        note(`${label(item)}: ${(error as Error).message.split("\n")[0]}`);
      }
    }
  }));
}

/** Asks twice before saying that a server did not answer. */
async function patientInspect(url: string): Promise<Inspection> {
  const first = await inspect(url);
  if (first.state !== "no-answer") return first;
  await new Promise((done) => setTimeout(done, 10_000));
  return inspect(url);
}

/** Adds up daily downloads from npm and PyPI. Both publish late, so the newest day is often still empty. */
export function summarise(sources: Map<string, number>[]): Downloads | undefined {
  const ends = sources.map((days) => [...days].filter(([, n]) => n > 0).map(([d]) => d).sort().at(-1)).filter((d) => d !== undefined);
  const until = ends.sort()[0];
  if (!until) return undefined;
  const last = Date.parse(until);
  const onDay = (back: number) => {
    const key = day(new Date(last - back * 86_400_000));
    return sources.reduce((sum, days) => sum + (days.get(key) ?? 0), 0);
  };
  const sum = (from: number, count: number) => Array.from({ length: count }, (_, i) => onDay(from + i)).reduce((a, b) => a + b, 0);
  const weeks = 24;
  return {
    month: sum(0, 30),
    until,
    weeks: {
      first: day(new Date(last - (weeks * 7 - 1) * 86_400_000)),
      counts: Array.from({ length: weeks }, (_, i) => sum((weeks - 1 - i) * 7, 7)),
    },
  };
}

export async function collect(servers: Server[], folder = DATA): Promise<void> {
  const today = day(new Date());
  const before = readLatest(folder);
  const latest: Latest = { date: today, servers: {} };
  const changes: LoggedChange[] = [];
  const entry = (id: string) => (latest.servers[id] ??= {});

  const hosted = servers.filter((s) => s.endpoint);
  const repos = [...new Set(servers.flatMap((s) => s.repo ?? []))];

  const checks = each(hosted, 12, (s) => s.id, async (server) => {
    const seen = await patientInspect(server.endpoint!);
    const check: Checked = { state: seen.state };
    if (seen.state === "no-answer") check.reason = seen.reason;
    if (seen.state === "answered") {
      const tools = saved(seen.tools);
      Object.assign(check, {
        ms: seen.ms,
        protocol: seen.protocol,
        version: seen.serverVersion,
        tools: tools.length,
        labelled: tools.filter((t) => t.label !== "unlabelled").length,
        findings: findingsIn(seen.tools),
      });
      const known = readTools(server.id, folder);
      if (known) changes.push(...changesBetween(known, tools).map((c) => ({ date: today, server: server.id, ...c })));
      writeJson(join(folder, "tools", `${server.id}.json`), tools);
    }
    entry(server.id).check = check;
  });

  const github = (async () => {
    const facts = await repoFacts(repos);
    await each(repos, 6, (r) => `stars of ${r}`, async (repo) => {
      const found = facts.get(repo);
      if (!found) return note(`${repo}: not found on GitHub`);
      const weeks = await starWeeks(repo).catch(() => null);
      for (const s of servers.filter((x) => x.repo === repo)) entry(s.id).github = { ...found, ...(weeks ? { starWeeks: weeks } : {}) };
    });
  })();

  // PyPI's statistics service asks for few requests at a time.
  const downloads = each(servers.filter((s) => s.npm || s.pypi), 2, (s) => `downloads of ${s.id}`, async (server) => {
    const sources = await Promise.all([server.npm ? npmDays(server.npm) : null, server.pypi ? pypiDays(server.pypi) : null]);
    const total = summarise(sources.filter((d) => d !== null));
    if (total) entry(server.id).downloads = total;
  });

  await Promise.all([checks, github, downloads]);
  if (hosted.length && !hosted.some((s) => latest.servers[s.id]?.check?.state !== "no-answer")) {
    throw new Error("No server answered at all, so the problem is on this side. Nothing was saved.");
  }

  // When a source is down for a day, keep the last number it gave instead of showing nothing.
  for (const s of servers) {
    const old = before.servers[s.id];
    const now = entry(s.id);
    if (!now.github && old?.github && s.repo) now.github = old.github;
    if (!now.downloads && old?.downloads && (s.npm || s.pypi)) now.downloads = old.downloads;
  }

  const ids = Object.keys(latest.servers).sort();
  latest.servers = Object.fromEntries(ids.map((id) => [id, latest.servers[id]!]));
  const entries: Day = Object.fromEntries(ids.map((id) => {
    const { check, github: g, downloads: d } = latest.servers[id]!;
    return [id, { s: check?.state, ms: check?.ms, t: check?.tools, stars: g?.stars, dl: d?.month }];
  }));

  writeJson(join(folder, "latest.json"), latest);
  writeJson(join(folder, "days", `${today}.json`), entries);
  const log = join(folder, "changes.jsonl");
  const lines = changes.sort((a, b) => a.server.localeCompare(b.server)).map((c) => `${JSON.stringify(c)}\n`).join("");
  write(log, (existsSync(log) ? readFileSync(log, "utf8") : "") + lines);

  const count = (state: string) => hosted.filter((s) => latest.servers[s.id]?.check?.state === state).length;
  note(`${today}: ${hosted.length} hosted servers. ${count("answered")} answered, ${count("sign-in")} ask for sign-in, ${count("no-answer")} did not answer. ${changes.length} changes.`);
}
