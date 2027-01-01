// Charts as plain HTML and SVG. Sizes are percentages, so they fit any screen without a script.
import type { Weeks } from "../sources.ts";
import { day } from "../sources.ts";
import { date, escape, type Html, html, number, shortDate } from "./html.ts";

export interface Bar {
  label: string;
  value: number;
  link?: string;
  tip?: string;
  strong?: boolean;
}

const table = (head: [string, string], rows: [string, string][]): Html => html`
<details class="table"><summary>Show as a table</summary><table><thead><tr><th scope="col">${head[0]}</th><th scope="col" class="n">${head[1]}</th></tr></thead>
<tbody>${rows.map(([a, b]) => html`<tr><td>${a}</td><td class="n">${b}</td></tr>`)}</tbody></table></details>`;

/** One row for each thing, longest first. The value is printed at the end of every bar. */
export function bars(rows: Bar[]): Html {
  const most = Math.max(...rows.map((r) => r.value), 1);
  return html`<ol class="bars">${rows.map((r) => html`
<li${r.tip ? html` data-tip="${r.tip}"` : ""}><span class="bar-name">${r.link ? html`<a href="${r.link}">${r.label}</a>` : r.label}</span>
<span class="bar-line"><svg aria-hidden="true"><rect class="${r.strong ? "mark strong" : "mark"}" x="-4" rx="4" height="100%" width="${((r.value / most) * 100).toFixed(2)}%"/></svg></span>
<span class="bar-value">${number(r.value)}</span></li>`)}</ol>`;
}

/** One whole, split into named parts. */
export function parts(rows: { label: string; value: number; tone: "a" | "b" | "c" }[], unit: string): Html {
  const total = rows.reduce((sum, r) => sum + r.value, 0) || 1;
  let at = 0;
  const shown = rows.filter((r) => r.value > 0);
  return html`<svg class="parts" role="img" aria-label="${rows.map((r) => `${r.label}: ${r.value}`).join(", ")}">${shown.map((r) => {
    const x = at;
    at += (r.value / total) * 100;
    return html`<svg x="${x.toFixed(2)}%" width="${((r.value / total) * 100).toFixed(2)}%" height="100%" data-tip="${r.label}: ${r.value} of ${total} ${unit}"><rect class="tone-${r.tone}" width="100%" height="100%"/></svg>`;
  })}</svg>
<ul class="legend">${rows.map((r) => html`<li><i class="key tone-${r.tone}"></i><b>${number(r.value)}</b> ${r.label.toLowerCase()}</li>`)}</ul>`;
}

/** One column for each week. */
export function columns(weeks: Weeks, what: string): Html {
  const { first, counts } = weeks;
  const top = niceTop(Math.max(...counts));
  const start = Date.parse(first);
  const from = (i: number) => day(new Date(start + i * 7 * 86_400_000));
  const step = 100 / counts.length;
  return html`<div class="columns"><div class="scale" aria-hidden="true"><span>${number(top)}</span><span>${number(top / 2)}</span><span>0</span></div>
<svg class="plot" role="img" aria-label="${what} each week from ${shortDate(first)}. The highest week had ${number(Math.max(...counts))}.">
<line class="grid" x2="100%" y1="0.5" y2="0.5"/><line class="grid" x2="100%" y1="50%" y2="50%"/>
${counts.map((n, i) => html`<g data-tip="Week of ${shortDate(from(i))}: ${number(n)}"><rect class="hit" x="${(i * step).toFixed(3)}%" width="${step.toFixed(3)}%" height="100%"/>${n > 0 && html`<rect class="mark" x="${(i * step + step * 0.14).toFixed(3)}%" width="${(step * 0.72).toFixed(3)}%" y="${(100 - (n / top) * 100).toFixed(2)}%" height="${((n / top) * 100).toFixed(2)}%"/>`}</g>`)}
<line class="axis" x2="100%" y1="100%" y2="100%"/></svg>
<div class="ends" aria-hidden="true"><span>${date(first)}</span><span>${date(from(counts.length - 1))}</span></div></div>
${table(["Week starting", what], counts.map((n, i) => [shortDate(from(i)), number(n)] as [string, string]).reverse())}`;
}

/** The next round, even number at or above n. */
export function niceTop(n: number): number {
  if (n <= 2) return 2;
  const size = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 6, 8, 10].map((m) => m * size).find((m) => m >= n && m % 2 === 0) ?? 10 * size;
}

/** A standalone picture of bars for the README, drawn for a light or a dark page. */
export function barsPicture(title: string, note: string, rows: Bar[], mode: "light" | "dark"): string {
  const c = mode === "light" ? { ink: "#1a1a1a", soft: "#5c5c5c", mark: "#1a1a1a" } : { ink: "#f0f0f0", soft: "#a3a3a3", mark: "#f0f0f0" };
  const most = Math.max(...rows.map((r) => r.value), 1);
  const [name, line, width] = [230, 30, 800];
  const height = 74 + rows.length * line;
  const room = width - name - 80;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escape(title)}" font-family="system-ui,-apple-system,'Segoe UI',sans-serif">
<text x="0" y="20" font-size="18" font-weight="700" fill="${c.ink}">${escape(title)}</text>
<text x="0" y="42" font-size="13" fill="${c.soft}">${escape(note)}</text>
${rows.map((r, i) => {
    const y = 62 + i * line;
    const w = Math.max((r.value / most) * room, 4);
    return `<text x="0" y="${y + 14}" font-size="14" fill="${c.ink}">${escape(r.label)}</text><path d="M${name} ${y + 2}h${(w - 4).toFixed(1)}a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-${(w - 4).toFixed(1)}z" fill="${c.mark}"/><text x="${(name + w + 8).toFixed(1)}" y="${y + 14}" font-size="13" fill="${c.soft}">${number(r.value)}</text>`;
  }).join("\n")}
</svg>
`;
}

/** A small badge that owners can show in their own README. */
export function badge(label: string, value: string, tone: "good" | "bad" | "plain"): string {
  const width = (text: string) => Math.round(text.length * 6.4 + 16);
  const [a, b] = [width(label), width(value)];
  const fill = { good: "#0b6b2e", bad: "#a3231f", plain: "#1a1a1a" }[tone];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a + b}" height="20" role="img" aria-label="${escape(`${label}: ${value}`)}"><path d="M3 0h${a - 3}v20H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#f5b700"/><path d="M${a} 0h${b - 3}a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3h-${b - 3}z" fill="${fill}"/><g font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="${a / 2}" y="14" fill="#1a1a1a">${escape(label)}</text><text x="${a + b / 2}" y="14" fill="#fff">${escape(value)}</text></g></svg>
`;
}
