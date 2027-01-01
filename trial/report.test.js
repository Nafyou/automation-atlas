import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { measure } from "./measure.js";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const catalog = read("../public/catalog.json");
const example = () => read("./towels.json");

test("pool unequal batches by time, including setup and recovery", () => {
  const result = measure(example(), catalog);
  assert.equal(result.title, "Fold and sort by destination");
  assert.equal(result.baseline.acceptedPerHour, 180);
  assert.equal(result.candidate.acceptedPerHour, 144);
  assert.equal(result.candidate.labor, 500);
  assert.equal(result.candidate.rescue, 180);
  assert.deepEqual(result.candidate.interventions, [
    {reason: "double pick", events: 3, seconds: 130},
    {reason: "reset", events: 2, seconds: 50},
  ]);
  assert.deepEqual(result.comparison, {
    laborSecondsSaved: 300,
    laborSecondsSavedPerUnit: 7.5,
    elapsedSecondsAdded: 200,
    omitOnePairSecondsSavedPerUnit: [220 / 30, 230 / 30],
  });
});

test("retain failed attempts and suppress savings even for matched failures", () => {
  const data = example();
  for (const pair of data.pairs) pair.candidate.accepted = 0;
  let report = measure(data, catalog);
  assert.equal(report.candidate.acceptedPerHour, 0);
  assert.equal(report.candidate.elapsed, 1000);
  assert.equal(report.comparison, null);
  for (const pair of data.pairs) pair.baseline.accepted = 0;
  report = measure(data, catalog);
  assert.equal(report.comparison, null);
});

test("report regressions; do not infer a range from one pair", () => {
  const data = example();
  data.pairs.length = 1;
  const pair = data.pairs[0];
  [pair.baseline, pair.candidate] = [pair.candidate, pair.baseline];
  const c = measure(data, catalog).comparison;
  assert.equal(c.laborSecondsSaved, -80);
  assert.equal(c.elapsedSecondsAdded, -30);
  assert.equal(c.omitOnePairSecondsSavedPerUnit, null);
});

test("reject ambiguous or impossible measurements rather than skipping rows", () => {
  for (const [edit, reason] of [
    [d => d.task = "t9999", /Unknown catalog/],
    [d => delete d.source, /missing source/],
    [d => d.source = "real", /source must/],
    [d => d.pairs.push(d.pairs[0]), /Duplicate/],
    [d => d.pairs = [], /at least one/],
    [d => d.pairs[0].units = 0, /integer/],
    [d => d.pairs[0].candidate.accepted = 11, /exceeds workload/],
    [d => d.pairs[0].candidate.elapsed = 119, /operator time/],
    [d => d.pairs[0].candidate.interventions[0].seconds = -2, /integer/],
    [d => d.pairs[0].baseline.routine = "30", /integer/],
    [d => d.pairs[0].candidate.extraRetries = 2, /unexpected/],
  ]) {
    const data = example();
    edit(data);
    assert.throws(() => measure(data, catalog), reason);
  }
});

test("CLI emits parseable JSON and inert HTML, and fails closed", t => {
  const cwd = mkdtempSync(join(tmpdir(), "atlas-trial-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const script = fileURLToPath(new URL("./report.js", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, "input.json", ...args],
    { cwd, encoding: "utf8" });
  const data = example();
  data.protocol = "<script>alert(1)</script>";
  const write = () => writeFileSync(join(cwd, "input.json"), JSON.stringify(data));
  write();
  const json = run();
  assert.equal(json.status, 0);
  assert.deepEqual(JSON.parse(json.stdout), measure(data, catalog));
  const html = run("--html");
  assert.equal(html.status, 0);
  assert.match(html.stdout, /SYNTHETIC/);
  assert.match(html.stdout, /300s less operator time/);
  assert.match(html.stdout, /&lt;script&gt;/);
  assert.doesNotMatch(html.stdout, /<script>/);
  data.pairs[0].baseline.accepted--;
  write();
  assert.match(run("--html").stdout, /savings withheld/);
  delete data.pairs[0].baseline;
  write();
  const failed = run();
  assert.equal(failed.status, 1);
  assert.equal(failed.stdout, "");
  assert.match(failed.stderr, /missing baseline/);
});
