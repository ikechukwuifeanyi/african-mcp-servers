// Filters the list, shows a tip over a chart and copies an address. The pages work without it.
const $ = (q, from = document) => from.querySelector(q);
const $$ = (q, from = document) => [...from.querySelectorAll(q)];

const form = $("#filters");
if (form) {
  form.hidden = false;
  const rows = $$("#servers tbody tr");
  const board = $$(".board button");
  const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const texts = new Map(rows.map((row) => [row, plain(`${row.textContent} ${row.dataset.where}`)]));
  const fields = ["q", "purpose", "money", "open"];
  const FIRST = 20;
  let country = "";
  let all = false;

  const show = () => {
    const words = plain(form.q.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const row of rows) {
      const ok = (!country || row.dataset.where.split("|").includes(country)) &&
        (!form.purpose.value || row.dataset.purpose === form.purpose.value) &&
        (!form.money.value || row.dataset.money === form.money.value) &&
        (!form.open.checked || row.dataset.state === "answered") &&
        words.every((w) => texts.get(row).includes(w));
      count += ok;
      row.hidden = !ok || (!all && count > FIRST);
    }
    $("#more").hidden = all || count <= FIRST;
    $("#more").textContent = `Show all ${count} servers`;
    for (const b of board) b.setAttribute("aria-pressed", String(b.value === country));
    $("#count").textContent = `${count} ${count === 1 ? "server" : "servers"}${country ? ` for ${country}` : ""}`;
    $("#nothing").hidden = count > 0;
    const query = new URLSearchParams();
    if (country) query.set("country", country);
    for (const f of fields) {
      const value = f === "open" ? (form.open.checked ? "1" : "") : form[f].value;
      if (value) query.set(f, value);
    }
    history.replaceState(null, "", `${location.pathname}${query.size ? `?${query}` : ""}${location.hash}`);
  };

  const query = new URLSearchParams(location.search);
  country = board.some((b) => b.value === query.get("country")) ? query.get("country") : "";
  form.q.value = query.get("q") ?? "";
  form.purpose.value = query.get("purpose") ?? "";
  form.money.value = query.get("money") ?? "";
  form.open.checked = query.get("open") === "1";

  form.addEventListener("input", show);
  form.addEventListener("submit", (e) => e.preventDefault());
  const clear = () => {
    country = "";
    form.reset();
    show();
  };
  $("#clear").addEventListener("click", clear);
  $("#more").addEventListener("click", () => {
    const next = rows.filter((row) => !row.hidden).length;
    all = true;
    show();
    rows.filter((row) => !row.hidden)[next]?.querySelector("a").focus();
  });
  for (const b of board) {
    b.addEventListener("click", () => {
      country = b.value === country ? "" : b.value;
      show();
      $("#list").scrollIntoView({ block: "start" });
    });
  }
  show();
  // Hiding rows moves everything below them, so go to the linked section again.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
}

const tip = document.createElement("div");
tip.className = "tip";
tip.hidden = true;
tip.setAttribute("aria-hidden", "true");
document.body.append(tip);
document.addEventListener("pointermove", (e) => {
  const mark = e.target.closest?.("[data-tip]");
  tip.hidden = !mark;
  if (!mark) return;
  tip.textContent = mark.dataset.tip;
  const { width, height } = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(e.clientX + 12, innerWidth - width - 8))}px`;
  tip.style.top = `${e.clientY - height - 12 < 8 ? e.clientY + 18 : e.clientY - height - 12}px`;
});
document.addEventListener("pointerleave", () => { tip.hidden = true; });

for (const button of $$("[data-copy]")) {
  button.hidden = !navigator.clipboard;
  button.addEventListener("click", async () => {
    await navigator.clipboard.writeText(button.dataset.copy);
    button.textContent = "Copied";
    setTimeout(() => { button.textContent = "Copy"; }, 2000);
  });
}
