// Turns a tool list into facts that anyone can check again. Every rule looks only at what the server says about
// itself: names, descriptions and labels. None of them proves that a server is safe.
import { createHash } from "node:crypto";
import type { Tool } from "./mcp.ts";

const READS = new Set(("get list read find search fetch check lookup look resolve verify validate query show view count " +
  "calculate compute compare estimate quote preview describe is has track screen summarize summarise explain rank " +
  "status history info details rates fees schema docs").split(" "));
/** Verbs that spend or move money whatever follows them. */
const PAYS = new Set("pay charge purchase buy refund withdraw payout topup debit book order".split(" "));
/** Verbs that do so only together with a word from MONEY. */
const STARTS = new Set("send transfer create initiate initialize start place issue request submit approve reverse convert process trade".split(" "));
const ALTERS = new Set("delete remove cancel update edit pause unpause disable enable write save".split(" "));
/** Verbs from STARTS that often only calculate, as "convert_currency" does. */
const VAGUE = new Set("convert process request start trade".split(" "));
const MONEY = new Set(("money payment payments transfer transfers refund refunds payout payouts charge charges funds fund airtime " +
  "checkout transaction ride order invoice stk b2c b2b stablecoin topup withdrawal").split(" "));
const HIDDEN = /[\u00AD\u200B\u2060-\u2064\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]/u;

export type Label = "reads" | "changes" | "unlabelled";

export interface ToolFacts {
  name: string;
  label: Label;
  /** The name suggests that it can send, charge, refund or spend money. */
  money: boolean;
}

export interface Finding {
  rule: "label-disagrees" | "money-unlabelled" | "no-description" | "hidden-characters";
  tool: string;
}

export const RULES: Record<Finding["rule"], string> = {
  "label-disagrees": "Labelled read only, but the name suggests it changes something",
  "money-unlabelled": "The name suggests it moves money, and it has no label saying so",
  "no-description": "Has no description, so an agent has to guess what it does",
  "hidden-characters": "The description holds characters that people cannot see",
};

function words(name: string): string[] {
  return name.replace(/([a-z\d])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z\d]+/).filter(Boolean);
}

/**
 * Whether the name says that the tool does something, as "transfer_funds" does.
 * Any reading word settles it the other way: "list_transfers", "order_status", "company_register_search".
 * The part before a dot is a group name, so "pay.country_rates" is about rates.
 */
function acts(name: string): { changes: boolean; money: boolean } {
  const all = words(name.slice(name.lastIndexOf(".") + 1));
  if (all.some((w) => READS.has(w))) return { changes: false, money: false };
  const money = all.some((w) => PAYS.has(w)) || (all.some((w) => STARTS.has(w)) && all.some((w) => MONEY.has(w)));
  const altered = all.some((w) => ALTERS.has(w));
  return { changes: money || altered || all.some((w) => STARTS.has(w) && !VAGUE.has(w)), money: money && !altered };
}

export function factsAbout(tool: Tool): ToolFacts {
  const hints = tool.annotations;
  const label: Label = hints?.readOnlyHint === true ? "reads"
    : hints?.readOnlyHint === false || hints?.destructiveHint !== undefined ? "changes" : "unlabelled";
  return { name: tool.name, label, money: acts(tool.name).money };
}

export function findingsIn(tools: Tool[]): Finding[] {
  return tools.flatMap((tool) => {
    const { label, money } = factsAbout(tool);
    const found: Finding["rule"][] = [];
    if (label === "reads" && acts(tool.name).changes) found.push("label-disagrees");
    if (label === "unlabelled" && money) found.push("money-unlabelled");
    if (!tool.description?.trim()) found.push("no-description");
    if (HIDDEN.test(tool.description ?? "")) found.push("hidden-characters");
    return found.map((rule) => ({ rule, tool: tool.name }));
  });
}

export interface SavedTool extends ToolFacts {
  description: string;
  /** Short fingerprints, so a change shows even when the saved text is cut. */
  descriptionHash: string;
  inputsHash: string;
}

/** What is kept about each tool from one day to the next. */
export function saved(tools: Tool[]): SavedTool[] {
  return tools.map((tool) => ({
    ...factsAbout(tool),
    description: clean(tool.description ?? "", 240),
    // Some descriptions carry a live count or date. Digits are ignored so that those do not look like a change every day.
    descriptionHash: hash((tool.description ?? "").replace(/\d+/g, "#")),
    inputsHash: hash(stable(tool.inputSchema)),
  })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export interface Change {
  kind: "added" | "removed" | "description" | "inputs" | "label";
  tool: string;
}

export function changesBetween(before: SavedTool[], after: SavedTool[]): Change[] {
  const old = new Map(before.map((t) => [t.name, t]));
  const now = new Set(after.map((t) => t.name));
  const changes: Change[] = before.filter((t) => !now.has(t.name)).map((t) => ({ kind: "removed", tool: t.name }));
  for (const tool of after) {
    const was = old.get(tool.name);
    if (!was) changes.push({ kind: "added", tool: tool.name });
    else {
      if (was.label !== tool.label) changes.push({ kind: "label", tool: tool.name });
      if (was.descriptionHash !== tool.descriptionHash) changes.push({ kind: "description", tool: tool.name });
      if (was.inputsHash !== tool.inputsHash) changes.push({ kind: "inputs", tool: tool.name });
    }
  }
  return changes;
}

/** One line of plain text: no hidden characters, no line breaks, cut at a word. */
export function clean(text: string, max: number): string {
  const line = text.replace(new RegExp(HIDDEN, "gu"), "").replace(/[\p{Cc}\s]+/gu, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).trimEnd()}…`;
}

function hash(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** JSON with sorted keys, because servers may send the same schema in a different order. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v) ?? "";
}
