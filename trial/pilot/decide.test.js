import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const here = name => fileURLToPath(new URL(name, import.meta.url));
function run(changes = {}, alter = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), "atlas-pilot-"));
  try {
    const trial = JSON.parse(readFileSync(here("../towels.json")));
    const costs = JSON.parse(readFileSync(here("./example.json")));
    alter(trial);
    writeFileSync(join(dir, "trial"), JSON.stringify(trial));
    writeFileSync(join(dir, "costs"), JSON.stringify({...costs, ...changes}));
    const r = spawnSync(process.execPath, [here("./decide.js"), "trial", "costs"],
      {cwd: dir, encoding: "utf8"});
    if (r.status !== 0) throw Error(r.stderr);
    return JSON.parse(r.stdout);
  } finally { rmSync(dir, {recursive:true, force:true}); }
}
test("base case reverses under cost stress", () => {
  const p = run();
  assert.equal(p.decision, "HOLD");
  assert.equal(p.breakEvenAvoidablePercent, 70.83);
  assert.deepEqual(p.staffing.map(s => s.netHorizonUSD), [-3060,-900,180,1260]);
  assert.deepEqual(p.cases.map(s => s.netHorizonUSD), [180,108,252,180,-360,-432,-288,-360]);
});
test("incomplete output withholds economics", () => {
  const p = run({}, t => t.pairs[0].candidate.accepted--);
  assert.match(p.decision, /^STOP/);
  assert.equal(p.cases, undefined);
});
test("a favorable observed example still fails if a single omission breaks capacity", () => {
  const observed = t => { t.source = "observed"; };
  assert.equal(run({monthlyUSD: 0, stationHoursPerMonth: 50}, observed).decision,"HOLD");
  assert.match(run({monthlyUSD: 0}, observed).decision, /^Review/);
  assert.equal(run({monthlyUSD: 0}).decision,"HOLD");
});
test("extra work counts at full cost even when payroll cannot shrink", () => {
  const p = run({avoidablePercent:0}, t => {
    for (const x of t.pairs) [x.baseline,x.candidate] = [x.candidate,x.baseline];
  });
  assert.equal(p.breakEvenAvoidablePercent,null);
  assert.equal(p.cases[0].netMonthlyUSD,-540);
});
test("reject stale or invalid assumptions", () => {
  for (const change of [{unit:"shirts"},{task:"t065"},{avoidablePercent:101},
    {monthlyUSD:-1},{months:0},{typo:1}]) assert.throws(() => run(change), /Pilot error/);
});
