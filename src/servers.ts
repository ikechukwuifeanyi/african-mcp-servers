// The list. One file for each server in servers/, and the rules every file must follow.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = join(import.meta.dirname, "..");

export const MONEY = {
  moves: "Can move or spend money",
  reads: "Can see money, not move it",
  none: "Does not handle money",
} as const;
export type Money = keyof typeof MONEY;

export const PURPOSES = {
  banking: "Banking data", business: "Business", climate: "Climate", developers: "For developers", education: "Education",
  farming: "Farming", food: "Food", government: "Public data", health: "Health", identity: "Identity", insurance: "Insurance",
  jobs: "Jobs", language: "Language", law: "Law", markets: "Markets", messaging: "Messaging", payments: "Payments",
  places: "Places", power: "Electricity", property: "Property", research: "Research", safety: "Safety", shopping: "Shopping",
  tax: "Tax and pay", transport: "Transport",
} as const;
export type Purpose = keyof typeof PURPOSES;

const AFRICA = new Set(("DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU " +
  "MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW EH").split(" "));

export interface Server {
  id: string;
  name: string;
  summary: string;
  /** Two-letter country codes. Empty means the whole continent. */
  countries: string[];
  purpose: Purpose;
  maker: string;
  /** Made by the organisation whose service or data it offers. */
  official: boolean;
  money: Money;
  moneyNote?: string;
  /** owner/name on GitHub */
  repo?: string;
  endpoint?: string;
  npm?: string;
  pypi?: string;
  website?: string;
}

const KEYS = new Set(["name", "summary", "countries", "purpose", "maker", "official", "money", "moneyNote", "repo", "endpoint", "npm", "pypi", "website"]);

/** Every rule a server file breaks, in words a contributor can act on. */
export function problemsIn(id: string, value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ["The file must hold one JSON object"];
  const s = value as Record<string, unknown>;
  const out: string[] = [];
  const need = (ok: boolean, say: string) => { if (!ok) out.push(say); };
  const matches = (key: string, pattern: RegExp) => s[key] === undefined || (typeof s[key] === "string" && pattern.test(s[key]));
  const text = (key: string, max: number) => typeof s[key] === "string" && s[key].trim() === s[key] && s[key].length > 1 && s[key].length <= max && !/[<>\n|]/.test(s[key]);

  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id), "Name the file with small letters, numbers and hyphens");
  for (const key of Object.keys(s)) need(KEYS.has(key), `"${key}" is not a field we use`);
  need(text("name", 60), "name: 2 to 60 characters, without < > or |");
  need(text("summary", 200) && /\.$/.test(String(s["summary"])), "summary: one or two sentences of up to 200 characters, ending with a full stop");
  need(text("maker", 60), "maker: who makes it, in up to 60 characters");
  need(Array.isArray(s["countries"]) && s["countries"].every((c) => AFRICA.has(c)), "countries: a list of two-letter African country codes, or [] for the whole continent");
  need(typeof s["purpose"] === "string" && Object.hasOwn(PURPOSES, s["purpose"]), `purpose: one of ${Object.keys(PURPOSES).join(", ")}`);
  need(typeof s["official"] === "boolean", "official: true or false");
  need(typeof s["money"] === "string" && Object.hasOwn(MONEY, s["money"]), `money: one of ${Object.keys(MONEY).join(", ")}`);
  need(s["money"] === "none" ? s["moneyNote"] === undefined || text("moneyNote", 160) : text("moneyNote", 160), "moneyNote: say what it can do with money, in up to 160 characters");
  need(matches("repo", /^[\w.-]+\/[\w.-]+$/), "repo: owner/name on GitHub");
  need(matches("endpoint", /^https:\/\/[^\s"'<>]+$/), "endpoint: an https address");
  need(matches("website", /^https:\/\/[^\s"'<>]+$/), "website: an https address");
  need(matches("npm", /^(@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*$/), "npm: a package name");
  need(matches("pypi", /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/i), "pypi: a package name");
  need(Boolean(s["repo"] || s["endpoint"]), "Give a repo, an endpoint or both");
  need(Boolean(s["repo"] || s["website"]), "Give a website when there is no repo, so people can read about it");
  return out;
}

export function loadServers(folder = join(ROOT, "servers")): { servers: Server[]; problems: string[] } {
  const servers: Server[] = [];
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const file of readdirSync(folder).filter((f) => !f.startsWith(".")).sort()) {
    if (!file.endsWith(".json")) {
      problems.push(`${file}: only .json files belong here`);
      continue;
    }
    const id = file.slice(0, -5);
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(join(folder, file), "utf8"));
    } catch {
      problems.push(`${file}: is not valid JSON`);
      continue;
    }
    const found = problemsIn(id, value);
    problems.push(...found.map((p) => `${file}: ${p}`));
    if (found.length) continue;
    const server = { id, ...(value as Omit<Server, "id">) };
    for (const key of [server.endpoint, server.npm && `npm ${server.npm}`, server.pypi && `pypi ${server.pypi}`]) {
      if (!key) continue;
      const other = seen.get(key.toLowerCase());
      if (other) problems.push(`${file}: ${key} is already listed in ${other}`);
      seen.set(key.toLowerCase(), file);
    }
    servers.push(server);
  }
  return { servers, problems };
}

const names = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string): string =>
  ({ CD: "DR Congo", CG: "Congo", CI: "Côte d’Ivoire" })[code] ?? names.of(code) ?? code;

/** Where a server is listed: its country, or "Several countries". */
export const bay = (s: Server): string => (s.countries.length === 1 ? countryName(s.countries[0]!) : "Several countries");

/** Countries by number of servers, largest first, with "Several countries" last. */
export function bays(servers: Server[]): [string, Server[]][] {
  const groups = Map.groupBy(servers, bay);
  return [...groups].map(([name, list]) => [name, list.sort((a, b) => a.name.localeCompare(b.name, "en"))] as [string, Server[]])
    .sort(([a, x], [b, y]) => Number(a === "Several countries") - Number(b === "Several countries") || y.length - x.length || a.localeCompare(b));
}
