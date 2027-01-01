import assert from "node:assert/strict";
import { test } from "node:test";
import { check } from "../src/check.ts";
import { summarise } from "../src/collect.ts";
import { listMarkdown } from "../src/readme.ts";
import { marketplace, registryList, registryName } from "../src/share.ts";
import { loadServers, problemsIn } from "../src/servers.ts";
import { badge, bars, columns, niceTop } from "../src/site/charts.ts";
import { html } from "../src/site/html.ts";
import { start } from "./fake-server.ts";

const good = { name: "Name", summary: "Does something.", countries: ["NG"], purpose: "places", maker: "Ada", official: false, money: "none", repo: "a/b" };

test("every listed server follows the rules", () => {
  assert.deepEqual(loadServers().problems, []);
});

test("says what is wrong with a server file", () => {
  assert.deepEqual(problemsIn("good-id", good), []);
  const wrong: [object, RegExp][] = [
    [{ countries: ["US"] }, /countries/], [{ purpose: "toString" }, /purpose/], [{ money: "moves" }, /moneyNote/],
    [{ summary: "No full stop" }, /summary/], [{ name: "<b>x</b>" }, /name/], [{ endpoint: "http://a.b" }, /endpoint/],
    [{ website: "https://a.b/\" onclick=\"x" }, /website/], [{ repo: undefined }, /repo, an endpoint/], [{ extra: 1 }, /"extra"/],
  ];
  for (const [change, expected] of wrong) assert.match(problemsIn("good-id", { ...good, ...change }).join("\n"), expected);
  assert.match(problemsIn("Bad Id", good).join(), /Name the file/);
});

test("escapes everything a page is given", () => {
  const nasty = `<img src=x onerror="alert('1')">`;
  const safe = "&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;";
  assert.equal(html`<p>${nasty}</p>${[nasty]}`.text, `<p>${safe}</p>${safe}`);
  assert.ok(!bars([{ label: nasty, value: 1, tip: nasty }]).text.includes("<img"));
  assert.ok(!badge(nasty, nasty, "good").includes("<img"));
});

test("charts cope with nothing, zero and round numbers", () => {
  assert.deepEqual([0, 1, 3, 9, 10, 11, 101, 780].map((n) => niceTop(n)), [2, 2, 4, 10, 10, 20, 200, 800]);
  assert.ok(!/NaN|Infinity/.test(columns({ first: "2026-01-04", counts: [0, 0] }, "Stars").text + bars([]).text));
});

test("adds up downloads to the last day that both sources know", () => {
  const days = (last: string, count: number) => new Map<string, number>(Array.from({ length: count }, (_, i) =>
    [new Date(Date.parse(last) - i * 86_400_000).toISOString().slice(0, 10), 2] as const));
  const npm: Map<string, number> = days("2026-12-31", 180);
  npm.set("2027-01-01", 0);
  const total = summarise([npm, days("2026-12-30", 180)])!;
  assert.equal(total.until, "2026-12-30");
  assert.equal(total.month, 120);
  assert.equal(total.weeks.counts.length, 24);
  assert.equal(total.weeks.counts.at(-1), 28);
  assert.equal(summarise([new Map()]), undefined);
});

test("the list puts each server under its country", () => {
  const text = listMarkdown([{ id: "a", ...good } as never, { id: "b", ...good, name: "Two", countries: ["KE", "UG"] } as never]);
  assert.match(text, /### Nigeria[\s\S]*\[Name\][\s\S]*### Several countries[\s\S]*\[Two\]/);
});

test("a report carries no markup or mentions from the server", async () => {
  const server = await start("hostile");
  try {
    const { markdown } = await check(server.url, { local: true });
    assert.match(markdown, /Worth a look/);
    assert.ok(!/[@<>[\]()]|::/.test(markdown), markdown);
  } finally {
    await server.stop();
  }
});

test("the shared formats name every server once and follow the registry's limits", () => {
  const { servers } = loadServers();
  const names = servers.map(registryName);
  assert.equal(new Set(names).size, servers.length);
  const list = registryList(servers, { date: "", servers: {} }, (s) => `https://example.com/${s.id}`) as { servers: { server: { name: string; description: string } }[] };
  for (const { server } of list.servers) {
    assert.match(server.name, /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    assert.ok(server.description.length <= 100);
  }
  const { plugins } = marketplace(servers) as { plugins: unknown[] };
  assert.equal(plugins.length, servers.filter((s) => s.endpoint).length);
});
