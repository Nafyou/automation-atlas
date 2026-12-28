import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { valid } from "./rules.js";
const { tasks, activities } = JSON.parse(
  fs.readFileSync("public/catalog.json"),
);
test("catalog has unique IDs, safe links, supported icons and valid activity links", () => {
  const icons = fs.readFileSync("public/icons.svg", "utf8");
  assert.equal(new Set(tasks.map((t) => t.id)).size, tasks.length);
  for (const t of tasks) {
    assert.match(t.id, /^t[0-9]+$/);
    assert.ok(t.task && t.test && t.remaining && t.source);
    if (t.price) assert.ok(t.url);
    if (t.url) assert.equal(new URL(t.url).protocol, "https:");
    if (t.activity) assert.ok(activities.some((a) => a.name === t.activity));
    assert.ok(icons.includes('id="' + t.icon + '"'));
    assert.ok(tasks.filter((x) => x.ballot === t.ballot).length >= 5);
  }
});
const vote = {
  receipt: crypto.randomUUID(),
  a: "t001",
  b: "t002",
  choice: "t001",
};
test("both choices and neither accepted", () => {
  for (const choice of [vote.a, vote.b, "neither"])
    assert.ok(valid({ ...vote, choice }, tasks));
});
test("reject invalid submissions", () => {
  for (const change of [
    { b: vote.a },
    { a: "unknown" },
    { b: "t027" },
    { choice: "t005" },
    { choice: "" },
    { receipt: "foo" },
  ])
    assert.equal(valid({ ...vote, ...change }, tasks), false);
});
