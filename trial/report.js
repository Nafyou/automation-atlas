import { readFileSync } from "node:fs";
import { measure } from "./measure.js";

const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function overview({ comparison: c }) {
  if (!c) return "<h2>Incomplete work</h2><p>One or more units failed acceptance. Operator savings withheld: these methods did not both deliver the full workload.</p>";
  const [low, high] = c.omitOnePairSecondsSavedPerUnit ?? [];
  const labor = c.laborSecondsSaved;
  const elapsed = c.elapsedSecondsAdded;
  const sensitivity = low === undefined ? "Only one pair. Repeat before comparing batches."
    : `Drop any one pair: operator savings range from ${fmt(low)} to ${fmt(high)} seconds per unit. This is a sensitivity check, not a confidence interval.`;
  return `<h2>${fmt(Math.abs(labor))}s ${labor < 0 ? "more" : labor > 0 ? "less" : "change in"} operator time ·
    ${fmt(Math.abs(elapsed))}s ${elapsed > 0 ? "more" : elapsed < 0 ? "less" : "change in"} elapsed time</h2>
    <p>Operator seconds saved per unit: <strong>${fmt(c.laborSecondsSavedPerUnit)}</strong>. ${sensitivity}</p>`;
}

function html(result) {
  const { task, title, source, protocol, unit, units, baseline: a, candidate: b } = result;
  const warning = source === "observed" ? "Self-reported observations, not independently verified" : "Not field evidence";
  const row = (name, key) => `<tr><th scope="row">${name}</th><td>${fmt(a[key])}</td><td>${fmt(b[key])}</td></tr>`;
  const reasons = (run) => `<h3>${escape(run.name)}</h3>` + (run.events
    ? `<ul>${run.interventions.map(i => `<li>${escape(i.reason)} · ${i.events} ${i.events === 1 ? "event" : "events"} / ${fmt(i.seconds)}s</li>`).join("")}</ul>`
    : "<p>No interventions recorded.</p>");
  const batches = a.batches.map((x, i) => {
    const y = b.batches[i];
    const cell = r => `<td>${r.accepted}/${r.units} · ${r.labor}s / ${r.elapsed}s</td>`;
    return `<tr><th scope="row">${escape(x.id)}</th>${cell(x)}${cell(y)}</tr>`;
  }).join("");
  const heading = label => `<thead><tr><th scope="col">${label}</th><th scope="col">${escape(a.name)}</th><th scope="col">${escape(b.name)}</th></tr></thead>`;
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<title>Automation Atlas · ${task} · ${source}</title>
<style>
body{background:#faf9f3;color:#183334;max-width:46rem;margin:auto;padding:4vw;font:1rem/1.5 system-ui;overflow-wrap:anywhere}
h1,h2{line-height:1.2}h2{margin-top:2rem}strong,small{color:#065e50}small{font-weight:bold;letter-spacing:.06em}
table{width:100%;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums}
td,th{border-bottom:1px solid #c6ccc4;text-align:right;padding:.55rem .25rem}th:first-child{text-align:left}
thead,tr:last-child{background:#e6efe8}h2,h3{break-after:avoid}tr{break-inside:avoid}
@media(max-width:500px){table{font-size:.85rem}}
</style>
<main><small>AUTOMATION ATLAS / ${task} / ${source.toUpperCase()} · ${warning}</small>
<h1>${escape(title)}</h1>
<p>${a.batches.length} matched pairs · ${units} ${escape(unit)} per method. ${escape(protocol)}</p>
${overview(result)}
<table>${heading("Measure")}<tbody>
${row("Accepted","accepted")}${row("Elapsed (s)","elapsed")}${row("Accepted / hour","acceptedPerHour")}
${row("Setup (s)","setup")}${row("Routine (s)","routine")}${row("Interventions","events")}
${row("Recovery (s)","rescue")}${row("Operator total (s)","labor")}
</tbody></table>
<h2>Where did recovery time go?</h2>${reasons(a)}${reasons(b)}
<h2>Pair audit</h2><p>Accepted / attempted · operator seconds / elapsed seconds</p>
<table>${heading("Pair")}<tbody>${batches}</tbody></table>
<p>Catalog v${result.catalogVersion} · Suggested test: ${escape(result.test)}. Pooled rates include failed work. Operator time is not payroll savings.</p></main></html>`;
}

try {
  const [file, flag, ...extra] = process.argv.slice(2);
  if (!file || ![undefined, "--html"].includes(flag) || extra.length)
    throw new Error("Usage: node trial/report.js FILE.json [--html]");
  const read = path => JSON.parse(readFileSync(path, "utf8"));
  const result = measure(read(file), read(new URL("../public/catalog.json", import.meta.url)));
  console.log(flag ? html(result) : JSON.stringify(result, null, 2));
} catch (error) {
  console.error("Trial error:", error.message);
  process.exitCode = 1;
}
