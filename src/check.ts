// The checker people can run on any server.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { changesBetween, factsAbout, findingsIn, RULES, saved, type SavedTool } from "./facts.ts";
import { inspect, type Inspection } from "./mcp.ts";

export interface CheckOptions {
  local?: boolean;
  token?: string;
  /** A file with the tools you last agreed to. */
  known?: string;
  /** Write the tools seen now to that file. */
  save?: boolean;
}

export interface Report {
  ok: boolean;
  markdown: string;
  result: Inspection;
}

/** Names come from the server, so anything that could act as markdown, a mention or a terminal code is taken out. */
const plain = (text: string): string => text.replace(/[^\p{L}\p{N} ._/-]/gu, "").slice(0, 100);
const KINDS = { added: "was added", removed: "was removed", description: "has a new description", inputs: "takes different inputs", label: "has a different label" };

export async function check(url: string, options: CheckOptions = {}): Promise<Report> {
  const result = await inspect(url, {
    local: options.local ?? false,
    ...(options.token ? { headers: { authorization: `Bearer ${options.token}` } } : {}),
  });
  if (result.state === "sign-in") return { ok: false, result, markdown: "The server needs a sign-in, so its tools could not be read.\n" };
  if (result.state === "no-answer") return { ok: false, result, markdown: `The server did not answer: ${result.reason}.\n` };

  const { tools } = result;
  const facts = tools.map(factsAbout);
  const unlabelled = facts.filter((t) => t.label === "unlabelled").length;
  const payers = facts.filter((t) => t.money).map((t) => `\`${plain(t.name)}\``);
  const findings = findingsIn(tools);
  const lines = [
    `Answered in ${result.ms} ms with MCP ${plain(result.protocol)}. ${tools.length} ${tools.length === 1 ? "tool" : "tools"}, ${unlabelled} without a label.`,
    "",
    payers.length ? `Names that suggest moving money: ${payers.join(", ")}.` : "No tool name suggests moving money.",
  ];
  if (findings.length) lines.push("", "Worth a look:", "", ...findings.map((f) => `- \`${plain(f.tool)}\`: ${RULES[f.rule]}`));

  let changed = false;
  if (options.known && options.save) {
    writeFileSync(options.known, `${JSON.stringify(saved(tools), null, 1)}\n`);
    lines.push("", `Saved these tools to ${options.known}.`);
  } else if (options.known) {
    if (!existsSync(options.known)) throw new Error(`${options.known} does not exist. Make it with --save.`);
    const changes = changesBetween(JSON.parse(readFileSync(options.known, "utf8")) as SavedTool[], saved(tools));
    changed = changes.length > 0;
    lines.push("", ...(changed
      ? [`Different from ${options.known}:`, "", ...changes.map((c) => `- \`${plain(c.tool)}\` ${KINDS[c.kind]}`)]
      : [`The same as ${options.known}.`]));
  }
  lines.push("", "This reads what the server says about itself. It does not prove that the server is safe.");
  return { ok: !changed, result, markdown: `${lines.join("\n")}\n` };
}
