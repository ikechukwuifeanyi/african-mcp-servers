// Writes the whole website to public/. It works with no saved data too, so a fresh copy of the project builds.
import { createHash } from "node:crypto";
import { cpSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { RULES, type Label } from "../facts.ts";
import { bays, countryName, MONEY, PURPOSES, ROOT, type Server } from "../servers.ts";
import { registryList } from "../share.ts";
import type { Weeks } from "../sources.ts";
import { readChanges, readDays, readLatest, readTools, write, type Checked, type Latest, type LoggedChange, type State } from "../store.ts";
import { badge, bars, barsPicture, columns, parts, type Bar } from "./charts.ts";
import { date, escape, Html, html, number, plural, shortDate } from "./html.ts";

export const SITE = "https://ikechukwuifeanyi.github.io/african-mcp-servers/";
export const REPO = "https://github.com/ikechukwuifeanyi/african-mcp-servers";
const INDEXNOW_KEY = "7c1f0b6a94e84d53a2c7be1850d9f36e";
const PUBLIC = join(ROOT, "public");
const STATIC = join(import.meta.dirname, "static");

const STATES: Record<State, string> = { answered: "Answering", "sign-in": "Needs sign-in", "no-answer": "No answer" };
const LABELS: Record<Label, string> = { reads: "Reads only", changes: "Makes changes", unlabelled: "No label" };
const CHANGES: Record<LoggedChange["kind"], string> = {
  added: "was added", removed: "was removed", description: "has a new description", inputs: "takes different inputs", label: "has a different label",
};

type Entry = NonNullable<Latest["servers"][string]>;
interface Row extends Entry {
  s: Server;
}

const version = createHash("sha256").update(readdirSync(STATIC).sort().map((f) => readFileSync(join(STATIC, f), "base64")).join()).digest("hex").slice(0, 8);

interface Page {
  /** "" for the home page, "method/" and so on for others. */
  path: string;
  title: string;
  description: string;
  body: Html;
  data?: object;
}

function layout(page: Page): string {
  const missing = page.path === "404.html";
  const root = missing ? new URL(SITE).pathname : "../".repeat(page.path.split("/").length - 1) || "./";
  const link = (path: string, text: string) =>
    html`<a href="${root}${path}"${page.path === path ? html` aria-current="page"` : ""}>${text}</a>`;
  return `<!doctype html>\n${html`<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'self';script-src 'self';img-src 'self';font-src 'self';base-uri 'none';form-action 'self'">
<title>${page.title}</title><meta name="description" content="${page.description}">
${missing ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${SITE}${page.path}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="Motor Park"><meta property="og:title" content="${page.title}"><meta property="og:description" content="${page.description}"><meta property="og:url" content="${SITE}${missing ? "" : page.path}"><meta property="og:image" content="${SITE}static/card.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Motor Park. African MCP servers, checked every day."><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}static/favicon.svg" type="image/svg+xml"><link rel="preload" href="${root}static/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}static/style.css?v=${version}"><link rel="alternate" type="application/atom+xml" title="Changes" href="${root}feed.xml">
<script type="module" src="${root}static/app.js?v=${version}"></script>
${page.data ? new Html(`<script type="application/ld+json">${JSON.stringify(page.data).replace(/</g, "\\u003c")}</script>`) : ""}</head>
<body><a class="skip" href="#main">Skip to content</a>
<header><div class="stripe"></div><div class="wrap top"><a class="brand" href="${root}">Motor Park</a><nav aria-label="Main">${link("", "Servers")}${link("changes/", "Changes")}${link("check/", "Check a server")}${link("use/", "Use the list")}${link("method/", "How it works")}<a href="${REPO}">GitHub</a></nav></div></header>
<main id="main" class="wrap">${new Html(page.body.text.replaceAll("~/", root))}</main>
<footer><div class="wrap"><p>Kept by <a href="https://github.com/ikechukwuifeanyi">Ifeanyi Ikechukwu</a>. Being listed does not mean a server is safe.</p><nav aria-label="More"><a href="${REPO}/issues/new/choose">Suggest or correct a server</a><a href="${root}feed.xml">Feed</a><a href="${root}use/">Data</a></nav></div><div class="stripe"></div></footer></body></html>`}\n`;
}

const status = (r: Row): Html =>
  r.check ? html`<span class="state ${r.check.state}">${STATES[r.check.state]}</span>`
    : r.s.endpoint ? html`<span class="soft">Not checked yet</span>` : html`<span class="soft">You run it yourself</span>`;
const money = (s: Server): Html => (s.money === "moves" ? html`<span class="pays">${MONEY.moves}</span>` : html`${MONEY[s.money]}`);
const where = (s: Server): string => (s.countries.length ? s.countries.map(countryName).join(", ") : "Across Africa");

function home(rows: Row[], latest: Latest): Page {
  const bySize = bays(rows.map((r) => r.s));
  const order = new Map(bySize.flatMap(([, list]) => list).map((s, i) => [s.id, i]));
  const sorted = rows.toSorted((a, b) => order.get(a.s.id)! - order.get(b.s.id)!);
  const countries = new Set(rows.flatMap((r) => r.s.countries));
  // A server for several countries counts in each of them.
  const counts = [...countries].map((c) => [countryName(c), rows.filter((r) => r.s.countries.includes(c)).length] as const)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const across = rows.filter((r) => !r.s.countries.length).length;
  const hosted = rows.filter((r) => r.check);
  const answering = hosted.filter((r) => r.check!.state === "answered").length;
  const description = `${rows.length} MCP servers for ${countries.size} African countries: what each one does, whether it can move money, and whether it is answering today.`;

  return {
    path: "",
    title: "Motor Park: African MCP servers, checked every day",
    description,
    data: {
      "@context": "https://schema.org", "@type": "Dataset", name: "African MCP servers", description, url: SITE,
      license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true, creator: { "@type": "Person", name: "Ifeanyi Ikechukwu", url: "https://github.com/ikechukwuifeanyi" },
      spatialCoverage: { "@type": "Place", name: "Africa" }, ...(latest.date && { dateModified: latest.date }),
      distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE}api/servers.json` },
    },
    body: html`
<section class="hero"><h1>African MCP servers, checked every day</h1>
<p>An MCP server lets an AI assistant use a real service, like a payment company or a court library. This list shows what each African server does, whether it can move money, and whether it is answering.</p>
${latest.date && html`<p class="today">On ${date(latest.date)}, ${answering} of ${hosted.length} hosted servers answered without a sign-in.</p>`}</section>
<div class="board" role="group" aria-label="Show servers for one country">${counts.map(([name, n]) => html`<button type="button" value="${name}" aria-pressed="false">${name} <span>${n}</span></button>`)}${across > 0 && html`<button type="button" value="Across Africa" aria-pressed="false">Across Africa <span>${across}</span></button>`}</div>

<section class="block" id="list"><h2>All servers</h2>
<form class="filters" id="filters" hidden><input type="search" name="q" placeholder="Search by name or what it does" aria-label="Search servers">
<select name="purpose" aria-label="Purpose"><option value="">Every purpose</option>${Object.entries(PURPOSES).filter(([k]) => rows.some((r) => r.s.purpose === k)).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select>
<select name="money" aria-label="Money"><option value="">Money: any</option>${Object.entries(MONEY).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select>
<label class="tick"><input type="checkbox" name="open"> Answering today</label><span class="count" id="count" role="status"></span></form>
<table class="servers" id="servers"><thead><tr><th scope="col">Server</th><th scope="col">Money</th><th scope="col">Today</th><th scope="col" class="n">Downloads,<br>30 days</th><th scope="col" class="n">GitHub<br>stars</th></tr></thead><tbody>
${sorted.map((r) => html`<tr data-where="${r.s.countries.length ? r.s.countries.map(countryName).join("|") : "Across Africa"}" data-purpose="${r.s.purpose}" data-money="${r.s.money}" data-state="${r.check?.state ?? ""}"><td><a class="name" href="~/servers/${r.s.id}/">${r.s.name}</a>${r.s.official && html`<span class="tag">Official</span>`}<div class="sum">${r.s.summary}</div><div class="where">${where(r.s)}</div></td><td class="money">${money(r.s)}</td><td>${status(r)}</td><td class="n" data-label="Downloads">${r.downloads && number(r.downloads.month)}</td><td class="n" data-label="Stars">${r.github && number(r.github.stars)}</td></tr>`)}</tbody></table>
<p class="none" id="nothing" hidden>No server matches. <button type="button" class="button" id="clear">Clear the filters</button></p>
<button type="button" class="button" id="more" hidden>Show all ${rows.length} servers</button></section>
${latest.date && numbers(rows)}`,
  };
}

function numbers(rows: Row[]): Html {
  const count = (test: (r: Row) => boolean) => rows.filter(test).length;
  const answered = rows.filter((r) => r.check?.state === "answered");
  const tools = answered.flatMap((r) => readTools(r.s.id) ?? []);
  const label = (l: Label) => tools.filter((t) => t.label === l).length;
  const versions = [...Map.groupBy(answered, (r) => r.check!.protocol ?? "unknown")].sort(([a], [b]) => (a < b ? 1 : -1));
  const stars = totalStars(rows);
  return html`<section class="block" id="numbers"><h2>What the numbers show</h2><div class="charts">
<div class="chart"><h3>Most downloaded</h3><p>Downloads from npm and PyPI in the last 30 days. Automated installs are counted too.</p>${bars(mostDownloaded(rows, "~/"))}</div>
<div class="chart"><h3>MCP version spoken</h3><p>The newest version of the protocol that each answering server agreed to use.</p>${bars(versions.map(([v, list]) => ({ label: v, value: list.length, tip: `${v}: ${plural(list.length, "server")}` })))}</div>
<div class="chart"><h3>What servers can do with money</h3><p>Read from each project’s own documentation and tools.</p>${parts([{ label: MONEY.moves, value: count((r) => r.s.money === "moves"), tone: "a" }, { label: MONEY.reads, value: count((r) => r.s.money === "reads"), tone: "b" }, { label: "Do not handle money", value: count((r) => r.s.money === "none"), tone: "c" }], "servers")}</div>
<div class="chart"><h3>Whether tools say what they do</h3><p>MCP lets a server label a tool as read only or as making changes. An assistant can use the label to decide when to ask you first.</p>${parts([{ label: "No label", value: label("unlabelled"), tone: "a" }, { label: "Labelled as making changes", value: label("changes"), tone: "b" }, { label: "Labelled as read only", value: label("reads"), tone: "c" }], "tools")}</div>
${stars && html`<div class="chart"><h3>New GitHub stars each week</h3><p>Across every listed project that has its code on GitHub.</p>${columns(stars, "New stars")}</div>`}
</div></section>`;
}

const mostDownloaded = (rows: Row[], root: string): Bar[] =>
  rows.filter((r) => r.downloads).sort((a, b) => b.downloads!.month - a.downloads!.month).slice(0, 10)
    .map((r) => ({ label: r.s.name, value: r.downloads!.month, link: `${root}servers/${r.s.id}/`, tip: `${r.s.name}: ${number(r.downloads!.month)} downloads` }));

/** Adds the weekly stars of every project together. A repository that holds two servers counts once. */
function totalStars(rows: Row[]): Weeks | undefined {
  const byRepo = new Map(rows.flatMap((r) => (r.github?.starWeeks ? [[r.s.repo!, r.github.starWeeks] as const] : [])));
  const weeks = new Map<string, number>();
  for (const { first, counts } of byRepo.values()) {
    counts.forEach((n, i) => {
      const key = new Date(Date.parse(first) + i * 7 * 86_400_000).toISOString().slice(0, 10);
      weeks.set(key, (weeks.get(key) ?? 0) + n);
    });
  }
  const sorted = [...weeks].sort(([a], [b]) => (a < b ? -1 : 1)).slice(-52);
  return sorted.length ? { first: sorted[0]![0], counts: sorted.map(([, n]) => n) } : undefined;
}

const copy = (text: string): Html =>
  html`<div class="copy"><code tabindex="0">${text}</code><button type="button" data-copy="${text}" hidden>Copy</button></div>`;
const changeLine = (c: LoggedChange): Html => html`<code>${c.tool}</code> ${CHANGES[c.kind]}`;

function serverPage(r: Row, days: [string, State][], changes: LoggedChange[]): Page {
  const { s, check, github, downloads } = r;
  const tools = check?.state === "answered" ? readTools(s.id) ?? [] : [];
  const answers = days.filter(([, state]) => state !== "no-answer").length;
  const findings = Map.groupBy(check?.findings ?? [], (f) => f.tool);
  const fact = (name: string, value: Html | string | false | undefined, small?: Html | string | false) =>
    value && html`<div><dt>${name}</dt><dd>${value}${small && html`<small>${small}</small>`}</dd></div>`;
  return {
    path: `servers/${s.id}/`,
    title: `${s.name} MCP server | Motor Park`,
    description: s.summary,
    data: {
      "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Servers", item: SITE }, { "@type": "ListItem", position: 2, name: s.name },
      ],
    },
    body: html`<article class="page"><h1>${s.name}</h1><p class="lead">${s.summary}</p>
<dl class="facts">
${fact(s.endpoint ? "Today" : "How it runs", status(r), checkNote(check))}
${fact("Money", money(s), s.moneyNote)}
${fact("Made by", s.maker, s.official ? "Official: made by the organisation itself" : "Independent of the service or data it uses")}
${fact("For", where(s), PURPOSES[s.purpose])}
${s.repo && fact("Code", html`<a href="https://github.com/${s.repo}">${s.repo}</a>`, github && html`${github.licence ?? "No licence found"}${github.archived && html`<br>Archived: no longer worked on`}`)}
${github && fact("Last code change", date(github.pushed), github.release ? `Latest release ${github.release.name}, ${date(github.release.date)}` : "No releases on GitHub")}
${github && fact("GitHub stars", number(github.stars), `${plural(github.forks, "fork")}, ${plural(github.commitsInYear, "commit")} in the last year`)}
${downloads && fact("Downloads", number(downloads.month), `In the 30 days to ${date(downloads.until)}, automated installs included`)}
</dl>
<section class="block"><h2>Use it</h2>
${s.endpoint && html`<p>Add this address to your AI assistant as a remote MCP server${check?.state === "sign-in" ? ". It will ask you to sign in or give a key" : ""}.</p>${copy(s.endpoint)}`}
${(s.npm || s.pypi) && html`<p>${s.endpoint ? "It is also published" : "It is published"} ${s.npm && html`on npm as <a href="https://www.npmjs.com/package/${s.npm}">${s.npm}</a>`}${s.npm && s.pypi && " and "}${s.pypi && html`on PyPI as <a href="https://pypi.org/project/${s.pypi}/">${s.pypi}</a>`}.</p>`}
<p>${s.repo ? html`The <a href="https://github.com/${s.repo}#readme">project’s own instructions</a> cover setup and any keys you need.` : html`Read more on <a href="${s.website!}">the maker’s website</a>.`}</p></section>
${days.length > 0 && html`<section class="block"><h2>Daily checks</h2><p>It answered on ${answers} of ${plural(days.length, "day")} checked.</p><ol class="days" aria-hidden="true">${days.slice(-90).map(([d, state]) => html`<li class="${state}" data-tip="${shortDate(d)}: ${STATES[state]}"></li>`)}</ol></section>`}
${tools.length > 0 && html`<section class="block"><h2>${plural(tools.length, "tool")}</h2><p class="soft">In the server’s own words. An assistant reads the same text.</p>
<table class="tools"><thead><tr><th scope="col">Tool</th><th scope="col">Label</th><th scope="col">What the server says</th></tr></thead><tbody>${tools.map((t) => html`<tr><td><code>${t.name}</code></td><td>${LABELS[t.label]}</td><td>${t.description}${findings.get(t.name)?.map((f) => html`<div><span class="pays">${RULES[f.rule]}</span></div>`)}</td></tr>`)}</tbody></table></section>`}
${(downloads || (github?.starWeeks && github.stars > 0)) && html`<section class="block"><h2>Use over time</h2><div class="charts">
${downloads && html`<div class="chart"><h3>Downloads each week</h3>${columns(downloads.weeks, "Downloads")}</div>`}
${github?.starWeeks && github.stars > 0 && html`<div class="chart"><h3>New GitHub stars each week</h3>${columns(github.starWeeks, "New stars")}</div>`}</div></section>`}
${changes.length > 0 && html`<section class="block"><h2>Changes to its tools</h2><ul class="log">${changes.slice(0, 50).map((c) => html`<li>${date(c.date)}: ${changeLine(c)}</li>`)}</ul></section>`}
<section class="block"><h2>For the maker</h2><p>Show today’s result in your README:</p><p><img src="~/badges/${s.id}.svg" alt="The badge for ${s.name}" height="20"></p>${copy(`[![Motor Park](${SITE}badges/${s.id}.svg)](${SITE}servers/${s.id}/)`)}
<p>Something wrong, or you want this removed? <a href="${REPO}/issues/new?template=correct.yml">Tell us</a>.</p></section></article>`,
  };
}

function checkNote(check: Checked | undefined): string | false {
  if (!check) return false;
  if (check.state === "no-answer") return `Asked twice: ${check.reason}`;
  if (check.state === "sign-in") return "Its tools are not public, so they are not shown here";
  return `First answer in ${number(check.ms!)} ms, MCP ${check.protocol}`;
}

function changesPage(changes: LoggedChange[], names: Map<string, string>, since: string | undefined): Page {
  const byDay = [...Map.groupBy(changes, (c) => c.date)].slice(0, 60);
  return {
    path: "changes/",
    title: "Changes to African MCP servers | Motor Park",
    description: "Every tool that a listed MCP server added, removed or rewrote, day by day.",
    body: html`<div class="page"><h1>What changed</h1><p class="lead">A hosted server can change its tools at any time, and an assistant that trusts it will use the new ones. Every change seen in the daily check is kept here.</p>
${byDay.length ? byDay.map(([d, list]) => html`<section class="block"><h2>${date(d)}</h2><ul class="log">${list.map((c) => html`<li>${names.has(c.server) ? html`<a href="~/servers/${c.server}/">${names.get(c.server)!}</a>` : c.server}: ${changeLine(c)}</li>`)}</ul></section>`)
      : html`<p>${since ? `No server has changed its tools since checks began on ${date(since)}.` : "The first check has not run yet."}</p>`}
<p>Follow along with the <a href="~/feed.xml">feed</a>.</p></div>`,
  };
}

const methodPage = (): Page => ({
  path: "method/",
  title: "How Motor Park checks MCP servers",
  description: "What is checked each day, where the numbers come from, and what they cannot tell you.",
  body: html`<article class="page"><h1>How it works</h1><p class="lead">Once a day, a scheduled job on GitHub asks every hosted server for its list of tools, reads the public numbers, and saves the result.</p><div class="prose">
<h2>What belongs here</h2><p>A server belongs if it serves people in an African country: a local payment company, a national law library, a local language. Each one is a small file that anyone can add or correct on GitHub.</p>
<h2>What the daily check does</h2><ul><li>Connects to each hosted server and reads its tool list. It never uses a tool and never signs in.</li><li>Asks a second time before recording that a server did not answer.</li><li>Compares the tools with the day before and records every difference.</li><li>Keeps the result for each day, so a server’s record builds up over time.</li></ul>
<h2>What “can move money” means</h2><p>The server can start, send or refund a payment, or place an order that costs money. This is worked out from the project’s documentation and tools, and anyone can correct it. It is a reason to take care, not a fault.</p>
<h2>What gets marked</h2><p>Four simple rules look at what a server says about its own tools:</p><ul>${Object.values(RULES).map((r) => html`<li>${r}.</li>`)}</ul><p>The rules read names, so they can be wrong. They show you where to look.</p>
<h2>What this cannot tell you</h2><ul><li><strong>Whether a server is safe.</strong> No one here has tested these servers for security. Read the code and try it with a test account first.</li><li><strong>How many people use a server.</strong> Only its owner can see that. Downloads and stars are the closest public numbers, and downloads include automated installs.</li><li><strong>What happens inside.</strong> A label is the server’s own claim.</li></ul>
<h2>Where the numbers come from</h2><p>Stars, releases and code changes come from GitHub. Downloads come from npm and PyPI. When a source is down, the last number it gave is kept.</p>
<h2>Use the data</h2><p>The <a href="~/use/">whole list</a> is free to use with credit, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The daily history is on the <a href="${REPO}/tree/data">data branch</a>.</p>
<h2>Who keeps it</h2><p><a href="https://github.com/ikechukwuifeanyi">Ifeanyi Ikechukwu</a>, who also makes <a href="~/servers/harmattan/">Harmattan</a>, one of the servers listed. It follows the same rules as the rest. If you own a server and want it corrected or removed, <a href="${REPO}/issues/new?template=correct.yml">open an issue</a>.</p></div></article>`,
});

const usePage = (hosted: number): Page => ({
  path: "use/",
  title: "Use the list of African MCP servers in your app | Motor Park",
  description: "Load every African MCP server into your own app at once, as plain data, in the MCP Registry format, or in Claude Code.",
  body: html`<article class="page"><h1>Use the list in your app</h1><p class="lead">Load every server at once. The files are free, need no key, and are updated once a day. Web pages on other sites can read them too.</p><div class="prose">
<h2>As plain data</h2><p>Every server with its countries, purpose, what it can do with money, its address and today’s result.</p></div>
${copy(`${SITE}api/servers.json`)}
<div class="prose"><h2>In the MCP Registry format</h2><p>The same answer the official MCP Registry gives for its list of servers. If your app reads the registry, it can read this without new code. The whole list is one page.</p></div>
${copy(`${SITE}api/registry.json`)}
<div class="prose"><h2>In Claude Code</h2><p>Add the list once. The ${hosted} servers that run online then show up as plugins, and nothing connects until you install one.</p></div>
${copy("claude plugin marketplace add ikechukwuifeanyi/african-mcp-servers")}${copy("claude plugin install ghana-gov-guide@motor-park")}
<div class="prose"><h2>In other assistants</h2><p>Each server’s page has the address to paste into the settings for remote MCP servers.</p>
<h2>Before you offer these to people</h2><ul><li>Let people choose. Every connected server adds its tools to what an assistant must read, so a few good ones work better than all of them.</li><li>Use the <code>money</code> field to ask for approval before a payment.</li><li>Show that being listed does not mean a server is safe.</li><li>Give credit, as <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> asks.</li></ul>
<h2>Need something else?</h2><p><a href="${REPO}/issues/new?template=idea.yml">Tell us</a> what your app reads, and we can add that format for everyone.</p></div></article>`,
});

const checkPage = (): Page => ({
  path: "check/",
  title: "Check your own MCP server | Motor Park",
  description: "Run the same check on any MCP server, on your computer or in GitHub Actions.",
  body: html`<article class="page"><h1>Check your own server</h1><p class="lead">The daily check is a small program that works on any MCP server. It reads the tool list, tells you what stands out, and never uses a tool.</p><div class="prose">
<h2>On your computer</h2><p>You need Node 22.18 or newer. There is nothing else to install.</p></div>
<pre tabindex="0"><code>git clone ${REPO}
cd african-mcp-servers
node src/cli.ts check https://your-server.example/mcp</code></pre>
<div class="prose"><h2>In GitHub Actions</h2><p>This step fails when your server stops answering, or when its tools differ from the ones you last agreed to.</p></div>
<pre tabindex="0"><code>- uses: ikechukwuifeanyi/african-mcp-servers@v1
  with:
    url: https://your-server.example/mcp
    known: mcp-tools.json</code></pre>
<div class="prose"><p>Make <code>mcp-tools.json</code> once with <code>--known mcp-tools.json --save</code> and commit it. After that, a tool that is added, removed or rewritten shows up before your users meet it.</p>
<h2>If it needs a key</h2><p>Put the key in an environment variable called <code>MCP_TOKEN</code>. It is sent only to the server you name.</p></div></article>`,
});

function feed(changes: LoggedChange[], names: Map<string, string>, updated: string): string {
  const groups = [...Map.groupBy(changes, (c) => `${c.date}|${c.server}`)].slice(0, 50);
  return `<?xml version="1.0" encoding="utf-8"?>\n${html`<feed xmlns="http://www.w3.org/2005/Atom"><title>Motor Park: changes to African MCP servers</title><id>${SITE}</id><link href="${SITE}changes/"/><link rel="self" href="${SITE}feed.xml"/><updated>${updated || "2027-01-01"}T00:00:00Z</updated><author><name>Motor Park</name></author>
${groups.map(([key, list]) => html`<entry><title>${names.get(list[0]!.server) ?? list[0]!.server}: ${plural(list.length, "change")} to its tools</title><id>${SITE}changes/#${key.replace("|", "-")}</id><link href="${SITE}servers/${list[0]!.server}/"/><updated>${list[0]!.date}T00:00:00Z</updated><content type="text">${list.map((c) => `${c.tool} ${CHANGES[c.kind]}`).join("\n")}</content></entry>`)}</feed>`}\n`;
}

export function build(servers: Server[]): number {
  const latest = readLatest();
  const rows: Row[] = servers.map((s) => ({ s, ...latest.servers[s.id] }));
  const names = new Map(servers.map((s) => [s.id, s.name]));
  const changes = readChanges().reverse();
  const days = readDays();
  const states = (id: string): [string, State][] => days.flatMap(([d, all]) => (all[id]?.s ? [[d, all[id].s]] : []));

  const pages = [
    home(rows, latest), changesPage(changes, names, days[0]?.[0]), methodPage(), checkPage(), usePage(servers.filter((s) => s.endpoint).length),
    ...rows.map((r) => serverPage(r, states(r.s.id), changes.filter((c) => c.server === r.s.id))),
  ];
  rmSync(PUBLIC, { recursive: true, force: true });
  const put = (path: string, text: string) => write(join(PUBLIC, path), text);
  for (const page of pages) put(`${page.path}index.html`, layout(page));
  put("404.html", layout({
    path: "404.html", title: "Page not found | Motor Park", description: "This page does not exist.",
    body: html`<div class="page"><h1>This page does not exist</h1><p class="lead">The server may have been renamed or removed.</p><p><a class="button" href="~/">See all servers</a></p></div>`,
  }));
  cpSync(STATIC, join(PUBLIC, "static"), { recursive: true });

  for (const r of rows) {
    const state = r.check?.state;
    put(`badges/${r.s.id}.svg`, badge("motor park", state ? STATES[state].toLowerCase() : "listed", state === "answered" ? "good" : state === "no-answer" ? "bad" : "plain"));
  }
  const top = mostDownloaded(rows, "");
  for (const mode of ["light", "dark"] as const) {
    put(`charts/downloads-${mode}.svg`, barsPicture("Most downloaded African MCP servers", "npm and PyPI downloads in the last 30 days, automated installs included", top, mode));
  }

  put("api/servers.json", `${JSON.stringify({
    about: `${SITE}method/`, licence: "CC-BY-4.0", checked: latest.date || null,
    servers: rows.map(({ s, check, github, downloads }) => ({
      ...s, page: `${SITE}servers/${s.id}/`,
      // Tool names only. Descriptions are written by others, and an assistant reading this file could take them as instructions.
      today: check ? { state: check.state, ms: check.ms, protocol: check.protocol, tools: readTools(s.id)?.map((t) => t.name) } : null,
      stars: github?.stars ?? null, downloadsIn30Days: downloads?.month ?? null, lastCodeChange: github?.pushed ?? null,
    })),
  }, null, 1)}\n`);
  put("api/registry.json", `${JSON.stringify(registryList(servers, latest, (s) => `${SITE}servers/${s.id}/`), null, 1)}\n`);
  put("llms.txt", `# Motor Park\n\n> African MCP servers, checked every day. Being listed does not mean a server is safe.\n\n- [All servers as JSON](${SITE}api/servers.json)\n- [The same list in the MCP Registry format](${SITE}api/registry.json)\n- [How it works](${SITE}method/)\n\n## Servers\n\n${rows.map(({ s }) => `- [${s.name}](${SITE}servers/${s.id}/): ${s.summary} ${MONEY[s.money]}.`).join("\n")}\n`);
  put("feed.xml", feed(changes, names, latest.date));
  put("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
  put("sitemap.xml", `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${escape(SITE + p.path)}</loc></url>`).join("")}</urlset>\n`);
  put(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
  return pages.length;
}
