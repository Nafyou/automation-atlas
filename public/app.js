const $ = (s) => document.querySelector(s),
  page = $("#page"),
  offline = location.protocol === "file:";
const escapeHTML = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
let catalog,
  tasks,
  groups,
  group = "Everyday",
  rounds = [],
  historyList = [],
  busy = false,
  failed = false;
const option = (items, sel) =>
  items
    .map(
      (i) =>
        "<option " +
        (sel === i ? "selected" : "") +
        ">" +
        escapeHTML(i) +
        "</option>",
    )
    .join("");
const chooser = () =>
  '<select aria-label="Comparison group" id="group">' +
  option(groups, group) +
  "</select>";
const shuffle = (a) => {
  for (let i = a.length - 1; i; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
function start() {
  const pool = tasks.filter((t) => t.ballot === group);
  rounds = shuffle(
    pool.flatMap((t, i) => pool.slice(i + 1).map((r) => shuffle([t, r]))),
  )
    .slice(0, 10)
    .map((pair) => ({ pair, receipt: crypto.randomUUID() }));
  historyList = [];
  failed = false;
}
function card(t, i) {
  return `<button class="card" data-choice="${t.id}"><i>${i ? "B" : "A"}</i><span class="seal"><svg aria-hidden="true"><use href="${offline ? "" : "/icons.svg"}#${t.icon}"/></svg></span><strong>${escapeHTML(t.task)}</strong></button>`;
}
function vote() {
  let n = historyList.length;
  if (n === rounds.length) {
    const picks = historyList.filter((t) => t?.id);
    page.innerHTML = `<div class="kicker">Your round · ${group}</div><h1>${picks.length ? "Your handoff list" : "Round complete"}</h1><p>${picks.length} selections · ${historyList.filter((x) => x === "neither").length} neither · ${historyList.filter((x) => !x).length} skipped</p><div class="actions"><button class="primary" id="again">New round</button><a class="link" href="#results">Community results ↗</a></div><div class="list">${[...new Set(picks)].map(detail).join("")}</div>`;
    $("#again").onclick = () => {
      start();
      vote();
    };
    return;
  }
  page.innerHTML = `<div class="kicker">The handoff survey</div><h1>Which task would you<br><em>gladly hand off?</em></h1><p>Imagine both are done well, for free. Pick the one you’d give up first.</p>
 <div class="tools">${chooser()}<small>Round ${n + 1} / ${rounds.length} <progress value="${n}" max="${rounds.length}"></progress></small></div>
 <div class="pairs">${card(rounds[n].pair[0], 0)}<span class="or">or</span>${card(rounds[n].pair[1], 1)}</div>
 <div class="actions"><button data-choice="neither">Keep both tasks</button><button class="quiet" data-choice="">Skip this pair</button></div>
 <div id="notice" role="status">${offline ? "Offline preview · selections stay on this page." : "Choices contribute to public totals. Skips are private."}</div>`;
  $("#group").onchange = (e) => {
    group = e.target.value;
    start();
    vote();
  };
  page
    .querySelectorAll("[data-choice]")
    .forEach((b) => (b.onclick = () => choose(b.dataset.choice)));
}
async function choose(choice) {
  if (busy) return;
  const current = rounds[historyList.length],
    { pair, receipt } = current;
  if (failed && failed !== choice && choice) {
    $("#notice").textContent = "Retry the original card or skip this pair.";
    return;
  }
  busy = true;
  try {
    if (choice && !offline) {
      $("#notice").textContent = "Saving choice…";
      let res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ a: pair[0].id, b: pair[1].id, choice, receipt }),
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw Error();
      await res.json();
    }
    if (current !== rounds[historyList.length]) return;
    failed = false;
    historyList.push(pair.find((x) => x.id === choice) || choice);
    if (route() === "vote") vote();
  } catch {
    if (current !== rounds[historyList.length]) return;
    failed = choice;
    if ($("#notice"))
      $("#notice").innerHTML =
        'Save unconfirmed. <button id="retry">Retry same choice</button> or skip.';
    if ($("#retry")) $("#retry").onclick = () => choose(choice);
  } finally {
    busy = false;
  }
}
function detail(t) {
  const act = catalog.activities.find((x) => x.name === t.activity);
  return `<details><summary><strong>${escapeHTML(t.task)}</strong><small>${escapeHTML(t.field)} · ${escapeHTML(t.price || "Price unknown")}</small></summary>
 <p><b>For</b> ${escapeHTML(t.user)} · ${escapeHTML(t.approach)}</p><p><b>First test</b> · ${escapeHTML(t.test)}</p><p><b>Still needed</b> · ${escapeHTML(t.remaining)}</p>
 <p>${t.url ? `<a href="${escapeHTML(t.url)}" target="_blank" rel="noopener">${escapeHTML(t.source)} ↗</a>` : "Buyer interview needed"} · ${escapeHTML(t.scope)}</p>
 ${act ? `<p>US context · ${act.percent}% took part in the broader category “${act.name}” on an average day. <a href="#method">See data</a></p>` : ""}</details>`;
}
function explore() {
  page.innerHTML = `<div class="kicker">Open catalog · US</div><h1>Task atlas</h1><p>Explore published costs and proposed tests. Prices cover only the product or service listed. No success rates are assumed.</p><div class="actions"><input aria-label="Search" placeholder="Search tasks, tools or buyers"><select aria-label="Field">${option(["All fields", ...new Set(tasks.map((t) => t.field))])}</select><button id="priced" aria-pressed="false">Prices only</button></div><div class="list"></div>`;
  const update = () => {
    const matches = tasks.filter(
      (t) =>
        (!$("select").selectedIndex || t.field === $("select").value) &&
        ($("#priced").ariaPressed !== "true" || t.price) &&
        [t.task, t.user, t.source, t.field]
          .join(" ")
          .toLowerCase()
          .includes($("input").value.toLowerCase()),
    );
    $(".list").innerHTML =
      "<p>" + matches.length + " tasks</p>" + matches.map(detail).join("");
  };
  $("input").oninput = $("select").onchange = update;
  $("#priced").onclick = (e) => {
    const b = e.target;
    b.ariaPressed = b.ariaPressed === "true" ? "false" : "true";
    b.classList.toggle("primary");
    update();
  };
  update();
}
async function results() {
  page.innerHTML = `<div class="kicker">Community choices</div><h1>What people picked</h1>${chooser()}<p>Share of recorded comparisons where each task was chosen. Keeping both counts toward both totals. Skips are excluded. These are volunteer responses, not a population estimate.</p><div class="list" id="scores">Loading…</div>`;
  $("#group").onchange = (e) => {
    group = e.target.value;
    start();
    results();
  };
  const el = $("#scores");
  if (offline) {
    el.textContent = "Community results require the live site.";
    return;
  }
  try {
    const rows = await (await fetch("/api/results")).json();
    const scores = tasks
      .filter((t) => t.ballot === group)
      .map((t) => {
        let total = 0,
          wins = 0;
        for (const r of rows) {
          if ([r.a, r.b].includes(t.id)) total += r.n;
          if (r.choice === t.id) wins += r.n;
        }
        return { t, total, wins, rate: wins / total };
      })
      .filter((s) => s.total)
      .sort((a, b) => b.rate - a.rate || b.total - a.total);
    el.innerHTML = scores.length
      ? scores
          .map(
            ({ t, total, wins, rate }) =>
              `<div class="row"><span>${escapeHTML(t.task)}<br><small>${wins} of ${total} · ${total < 30 ? "Early sample" : "Selections"}</small></span><b>${Math.round(rate * 100)}%</b></div>`,
          )
          .join("")
      : 'No votes in this group yet. <a href="#vote">Compare a pair →</a>';
  } catch {
    el.textContent = "Results unavailable. Try again later.";
  }
}
function method() {
  page.innerHTML = `<div class="kicker">Sources & methods</div><h1>Time and preference</h1><div class="article"><h2>Where the day goes</h2><p>US Bureau of Labor Statistics, 2025. The share of people age 15+ who did each activity on an average day, and average daily minutes across everyone, including nonparticipants. Categories cover many tasks.</p>
 ${catalog.activities.map((a) => `<div class="row"><span>${a.name}</span><b>${a.percent}% · ${(a.hours * 60).toFixed(1)} min</b></div>`).join("")}
 <a href="${catalog.reach}">Participation ↗</a> · <a href="${catalog.time}">Hours ↗</a>
 <h2>What the poll measures</h2><p>We draw random pairs within a group. Each round offers up to ten distinct pairs. Selection rates depend on the alternatives shown. Repeat visits are allowed. We measure preference under equal cost, not willingness to buy.</p>
 <p>The live app stores the two task IDs, your choice and a random receipt per comparison. Cloudflare uses the network address to limit requests. Results show aggregate counts. We do not request your name, camera or microphone.</p>
 <h2>Use the evidence</h2><p>Catalog snapshot · ${catalog.checked}. Confirm prices with the provider. Workload data and vendor examples do not establish buyer demand.</p>
 <a id="download" download="catalog.json">Download data</a> · <a href="https://github.com/Nafyou/automation-atlas">Contribute on GitHub ↗</a></div>`;
  $("#download").href = offline
    ? URL.createObjectURL(new Blob([JSON.stringify(catalog)]))
    : "/catalog.json";
}
function route() {
  return ["explore", "method", "results"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "vote";
}
function render() {
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + route()));
  ({ vote, method, results, explore })[route()]();
  scrollTo(0, 0);
}
async function boot() {
  catalog = window.previewData || (await (await fetch("/catalog.json")).json());
  tasks = catalog.tasks;
  groups = [...new Set(tasks.map((t) => t.ballot))].sort();
  start();
  onhashchange = render;
  render();
}
boot().catch(
  () => (page.textContent = "Could not load the catalog. Reload to retry."),
);
