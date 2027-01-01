// A pair is one matched workload, not two independent samples.
function check(condition, message) {
  if (!condition) throw new Error(message);
}

function fields(obj, keys, path) {
  check(obj && typeof obj === "object" && !Array.isArray(obj), path + ": expected object");
  for (const key of keys)
    check(Object.hasOwn(obj, key), path + ": missing " + key);
  for (const key of Object.keys(obj))
    check(keys.includes(key), path + ": unexpected " + key);
}

function label(value, path) {
  check(typeof value === "string" && value.trim() && !/\p{Cc}/u.test(value),
    path + ": expected nonempty single-line text");
  return value.trim();
}

function count(value, path, min = 0) {
  check(Number.isSafeInteger(value) && value >= min, path + ": expected integer >= " + min);
  return value;
}

function summarize(pairs, key) {
  const reasons = new Map();
  let accepted = 0, elapsed = 0, setup = 0, routine = 0, rescue = 0, events = 0;
  const batches = pairs.map(({ id, units, [key]: run }) => {
    const path = id + "." + key;
    fields(run, ["accepted", "elapsed", "setup", "routine", "interventions"], path);
    accepted += count(run.accepted, path + ".accepted");
    check(run.accepted <= units, path + ": accepted exceeds workload");
    elapsed += count(run.elapsed, path + ".elapsed", 1);
    setup += count(run.setup, path + ".setup");
    routine += count(run.routine, path + ".routine");
    check(Array.isArray(run.interventions), path + ": expected interventions array");
    let correction = 0;
    for (const event of run.interventions) {
      fields(event, ["reason", "seconds"], path + ".interventions");
      const reason = label(event.reason, path + ".reason");
      correction += count(event.seconds, path + ".seconds", 1);
      const group = reasons.get(reason) ?? { reason, events: 0, seconds: 0 };
      group.events++;
      group.seconds += event.seconds;
      reasons.set(reason, group);
    }
    events += run.interventions.length;
    rescue += correction;
    const labor = run.setup + run.routine + correction;
    check(labor <= run.elapsed, path + ": operator time exceeds elapsed time");
    return { id, units, accepted: run.accepted, elapsed: run.elapsed, labor };
  });
  count(elapsed, key + ".totalElapsed", 1);
  return {
    accepted, elapsed, setup, routine, rescue, events, labor: setup + routine + rescue,
    acceptedPerHour: 3600 * (accepted / elapsed),
    interventions: [...reasons.values()].sort((a, b) => b.seconds - a.seconds),
    batches,
  };
}

export function measure(data, catalog) {
  const labels = ["unit", "protocol", "baseline", "candidate"];
  fields(data, ["task", "source", ...labels, "pairs"], "trial");
  const task = catalog.tasks.find((item) => item.id === data.task);
  check(task, "Unknown catalog task");
  check(["synthetic", "simulation", "observed"].includes(data.source),
    "source must be synthetic, simulation or observed");
  for (const key of labels) label(data[key], key);
  check(data.baseline.trim() !== data.candidate.trim(), "Use distinct method names");
  check(Array.isArray(data.pairs) && data.pairs.length, "Expected at least one pair");

  const seen = new Set();
  let units = 0;
  for (const pair of data.pairs) {
    fields(pair, ["id", "units", "baseline", "candidate"], "pair");
    const id = label(pair.id, "pair.id");
    check(!seen.has(id), "Duplicate pair: " + id);
    seen.add(id);
    units += count(pair.units, id + ".units", 1);
  }
  count(units, "total units", 1);
  const baseline = summarize(data.pairs, "baseline");
  const candidate = summarize(data.pairs, "candidate");
  const complete = baseline.accepted === units && candidate.accepted === units;
  const saved = baseline.labor - candidate.labor;
  // Sensitivity to a single batch, not a confidence interval.
  let low = Infinity, high = -Infinity;
  if (complete && seen.size > 1) {
    baseline.batches.forEach((batch, i) => {
      const rate = (saved - batch.labor + candidate.batches[i].labor) / (units - batch.units);
      low = Math.min(low, rate);
      high = Math.max(high, rate);
    });
  }
  return {
    catalogVersion: catalog.version, task: task.id, title: task.task, test: task.test,
    source: data.source, protocol: data.protocol, unit: data.unit, units,
    baseline: { name: data.baseline, ...baseline },
    candidate: { name: data.candidate, ...candidate },
    comparison: complete ? {
      laborSecondsSaved: saved,
      laborSecondsSavedPerUnit: saved / units,
      elapsedSecondsAdded: candidate.elapsed - baseline.elapsed,
      omitOnePairSecondsSavedPerUnit: seen.size > 1 ? [low, high] : null,
    } : null,
  };
}
