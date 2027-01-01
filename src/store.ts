// What the daily check saves. It lives on the "data" branch, which is checked out as data/.
//   days/2027-01-01.json  one file for each day, never changed afterwards
//   tools/<id>.json       the tools a server offers now; git keeps every earlier version
//   changes.jsonl         one line for each change in a server's tools
//   latest.json           everything the website needs, replaced each day
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Change, Finding, SavedTool } from "./facts.ts";
import { ROOT } from "./servers.ts";
import type { RepoFacts, Weeks } from "./sources.ts";

export const DATA = join(ROOT, "data");

export type State = "answered" | "sign-in" | "no-answer";

export interface Checked {
  state: State;
  ms?: number;
  protocol?: string;
  version?: string;
  reason?: string;
  tools?: number;
  labelled?: number;
  findings?: Finding[];
}

export interface Downloads {
  /** The 30 days up to `until`. */
  month: number;
  until: string;
  weeks: Weeks;
}

export interface Latest {
  date: string;
  servers: Record<string, { check?: Checked; github?: RepoFacts & { starWeeks?: Weeks }; downloads?: Downloads }>;
}

/** One server on one day, kept small because it is kept forever. */
export type DayEntry = { s?: State; ms?: number; t?: number; stars?: number; dl?: number };
export type Day = Record<string, DayEntry>;

export interface LoggedChange extends Change {
  date: string;
  server: string;
}

function readJson<T>(path: string, fallback: T): T {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback;
}

export function write(path: string, text: string | Buffer): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

export const writeJson = (path: string, value: unknown): void => write(path, `${JSON.stringify(value, null, 1)}\n`);

export const readLatest = (folder = DATA): Latest => readJson(join(folder, "latest.json"), { date: "", servers: {} });
export const readTools = (id: string, folder = DATA): SavedTool[] | null => readJson(join(folder, "tools", `${id}.json`), null);

export function readChanges(folder = DATA): LoggedChange[] {
  const path = join(folder, "changes.jsonl");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as LoggedChange);
}

/** Every saved day, oldest first. */
export function readDays(folder = DATA): [string, Day][] {
  const path = join(folder, "days");
  if (!existsSync(path)) return [];
  return readdirSync(path).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort()
    .map((f) => [f.slice(0, 10), readJson<Day>(join(path, f), {})]);
}
