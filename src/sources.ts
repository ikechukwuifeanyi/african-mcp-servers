// Public numbers from GitHub, npm and PyPI.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Calls GitHub through its own command line tool, which is already signed in on a computer and in Actions. */
export async function gh(path: string, args: string[] = []): Promise<unknown> {
  const { stdout } = await run("gh", ["api", path, ...args], { maxBuffer: 20_000_000, timeout: 60_000 });
  return JSON.parse(stdout);
}

export interface RepoFacts {
  stars: number;
  forks: number;
  archived: boolean;
  licence: string | null;
  pushed: string;
  commitsInYear: number;
  release: { name: string; date: string } | null;
}

/** All repositories in a few requests. A repository that is gone is left out. */
export async function repoFacts(repos: string[], now = new Date()): Promise<Map<string, RepoFacts>> {
  const since = new Date(now.getTime() - 365 * 86_400_000).toISOString();
  const facts = new Map<string, RepoFacts>();
  for (let at = 0; at < repos.length; at += 40) {
    const batch = repos.slice(at, at + 40);
    const fields = batch.map((repo, i) => {
      const [owner, name] = repo.split("/");
      return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
        stargazerCount forkCount isArchived pushedAt licenseInfo { spdxId }
        latestRelease { tagName publishedAt }
        defaultBranchRef { target { ... on Commit { history(since: "${since}") { totalCount } } } }
      }`;
    });
    const answer = await graphql(`query { ${fields.join("\n")} }`);
    batch.forEach((repo, i) => {
      const r = answer[`r${i}`];
      if (!r) return;
      const licence = r.licenseInfo?.spdxId;
      facts.set(repo, {
        stars: r.stargazerCount,
        forks: r.forkCount,
        archived: r.isArchived,
        licence: licence && licence !== "NOASSERTION" ? licence : null,
        pushed: r.pushedAt,
        commitsInYear: r.defaultBranchRef?.target?.history?.totalCount ?? 0,
        release: r.latestRelease ? { name: r.latestRelease.tagName, date: r.latestRelease.publishedAt } : null,
      });
    });
  }
  return facts;
}

async function graphql(query: string): Promise<Record<string, any>> {
  try {
    return ((await gh("graphql", ["-f", `query=${query}`])) as { data: Record<string, unknown> }).data;
  } catch (error) {
    // gh fails when any single repository is missing, but still prints the rest.
    const out = (error as { stdout?: string }).stdout;
    const data = out ? (JSON.parse(out) as { data?: Record<string, unknown> }).data : undefined;
    if (data) return data;
    throw error;
  }
}

/** One number for each of the last weeks, oldest first. `week` is the Sunday each week starts on. */
export interface Weeks {
  first: string;
  counts: number[];
}

/** New stars in each of the last 52 full weeks. */
export async function starWeeks(repo: string): Promise<Weeks | null> {
  // GitHub gives 30 weeks a page, newest first.
  const pages = await Promise.all([1, 2].map((page) => gh(`repos/${repo}/stargazers/history?page=${page}`)));
  const recent = (pages.flat() as { week: number; total: number }[]).sort((a, b) => a.week - b.week).filter((w) => (w.week + 7 * 86_400) * 1000 <= Date.now()).slice(-52);
  const first = recent[0];
  return first ? { first: day(new Date(first.week * 1000)), counts: recent.map((w) => w.total) } : null;
}

async function json(url: string): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    const reply = await fetch(url, { headers: { "user-agent": "motor-park/1.0.0" }, signal: AbortSignal.timeout(20_000) });
    if (reply.ok) return reply.json();
    await reply.body?.cancel();
    if (attempt === 2 || (reply.status !== 429 && reply.status < 500)) throw new Error(`HTTP ${reply.status} from ${new URL(url).host}`);
    await new Promise((done) => setTimeout(done, 3_000 * (attempt + 1)));
  }
}

/** Downloads for each day, newest known day last. */
export async function npmDays(name: string): Promise<Map<string, number>> {
  const end = day(new Date());
  const start = day(new Date(Date.now() - 182 * 86_400_000));
  const { downloads } = (await json(`https://api.npmjs.org/downloads/range/${start}:${end}/${name}`)) as { downloads: { day: string; downloads: number }[] };
  return new Map(downloads.map((d) => [d.day, d.downloads]));
}

export async function pypiDays(name: string): Promise<Map<string, number>> {
  const { data } = (await json(`https://pypistats.org/api/packages/${name.toLowerCase()}/overall?mirrors=false`)) as { data: { date: string; downloads: number }[] };
  return new Map(data.map((d) => [d.date, d.downloads]));
}

export const day = (date: Date): string => date.toISOString().slice(0, 10);
