import { readFileSync } from "node:fs";
import { measure } from "../measure.js";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const round = n => Number(n.toFixed(2));

function decide(r, p) {
  if (p?.task !== r.task || p.unit !== r.unit)
    throw Error("Costs must match trial task and unit");
  const numbers = ["unitsPerMonth", "stationHoursPerMonth", "loadedHourlyUSD",
    "avoidablePercent", "pilotUSD", "setupUSD", "monthlyUSD", "months"];
  for (const k of numbers)
    if (!Number.isFinite(p[k]) || p[k] < 0 || p[k] > 1e9)
      throw Error("Invalid input: " + k);
  if (Object.keys(p).length !== numbers.length + 2 || p.avoidablePercent > 100 ||
      !Number.isInteger(p.unitsPerMonth) || !p.unitsPerMonth ||
      !Number.isInteger(p.months) || !p.months || !p.stationHoursPerMonth ||
      !p.loadedHourlyUSD)
    throw Error("Check percentage, volume, horizon, hours, rate and field names");

  const { baseline: a, candidate: b } = r;
  const out = { task: r.task, source: r.source, assumptions: p,
    accepted: [a.accepted, b.accepted], attemptedPerMethod: r.units };
  if (!r.comparison)
    return { ...out, decision: "STOP: incomplete work. Resolve quality before pricing." };

  const hours = (seconds, units) => seconds / units * p.unitsPerMonth / 3600;
  const upfront = p.setupUSD + p.pilotUSD;
  const volume = hours(r.comparison.laborSecondsSaved, r.units);
  const cost = p.monthlyUSD;
  const reasons = [];
  const cases = [];
  // Recompute both capacity and cash on the SAME remaining batches.
  function checkCase(omit, units, labor, baseline, candidate, multiplier) {
    const freed = hours(labor, units);
    const paid = freed > 0 ? freed * p.avoidablePercent / 100 : freed;
    const net = paid * p.loadedHourlyUSD - cost * multiplier;
    const total = net * p.months - upfront;
    const fit = Math.max(hours(baseline, units), hours(candidate, units)) <= p.stationHoursPerMonth;
    cases.push({ omit, costMultiplier: multiplier, fitsHours: fit,
      manualHours: round(hours(baseline, units)), assistedHours: round(hours(candidate, units)),
      netMonthlyUSD: round(net), netHorizonUSD: round(total) });
    if (!fit) reasons.push("Workload exceeds station hours");
    if (total <= 0) reasons.push("No positive cash return within horizon");
  }
  for (const multiplier of [1, 1.25]) {
    checkCase(null, r.units, r.comparison.laborSecondsSaved, a.elapsed, b.elapsed, multiplier);
    if (a.batches.length > 1) a.batches.forEach((x, i) => {
      const y = b.batches[i];
      checkCase(x.id, r.units - x.units, a.labor - x.labor - b.labor + y.labor,
        a.elapsed - x.elapsed, b.elapsed - y.elapsed, multiplier);
    });
  }
  if (a.batches.length < 2) reasons.push("Repeat with matched batches");
  if (r.source !== "observed") reasons.push("No field observations");
  const fractions = [...new Set([0, 50, 100, p.avoidablePercent])].sort((a,b) => a-b);
  return { ...out, decision: reasons.length ? "HOLD" : "Review with operator. Not purchase approval.",
    reasons: [...new Set(reasons)], upfrontUSD: round(upfront), freedHoursMonthly: round(volume),
    breakEvenAvoidablePercent: volume > 0 ?
      round(100 * (cost + upfront / p.months) / (volume * p.loadedHourlyUSD)) : null,
    staffing: fractions.map(percent => ({ avoidablePercent: percent,
      netHorizonUSD: round(((volume > 0 ? volume * percent / 100 : volume) *
        p.loadedHourlyUSD - cost) * p.months - upfront) })), cases };
}

try {
  const [file, config, ...extra] = process.argv.slice(2);
  if (!file || !config || extra.length)
    throw Error("Usage: node trial/pilot/decide.js TRIAL.json COSTS.json");
  const r = measure(read(file), read(new URL("../../public/catalog.json", import.meta.url)));
  console.log(JSON.stringify(decide(r, read(config)), null, 2));
} catch (err) {
  console.error("Pilot error:", err.message);
  process.exitCode = 1;
}
