import { test } from "node:test";
import assert from "node:assert/strict";
import { compare } from "../src/gate.ts";

const run = (passes: Record<string, boolean>) =>
  Object.entries(passes).map(([id, pass]) => JSON.stringify({ id, pass })).join("\n");
const many = (n: number, pass: (i: number) => boolean) =>
  run(Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i}`, pass(i)])));

test("a clear regression is 'worse'", () => {
  const r = compare(many(40, () => true), many(40, (i) => i >= 8));
  assert.equal(r.verdict, "worse");
  assert.deepEqual([r.n, r.lost, r.gained], [40, 8, 0]);
  assert.ok(r.p < 0.01 && r.high < 0);
});

test("a clear gain is 'better'", () => {
  assert.equal(compare(many(40, (i) => i >= 8), many(40, () => true)).verdict, "better");
});

test("swapped answers with the same total are 'unclear', not 'same'", () => {
  const r = compare(many(40, (i) => i % 2 === 0), many(40, (i) => i % 2 === 1));
  assert.equal(r.verdict, "unclear");
  assert.deepEqual([r.lost, r.gained, r.p], [20, 20, 1]);
});

test("five lost answers can't be told from noise", () => {
  assert.equal(compare(many(40, () => true), many(40, (i) => i >= 5)).verdict, "unclear");
});

test("rows are paired by id, not by order, and JSON arrays work too", () => {
  const head = JSON.stringify([{ id: "b", pass: true }, { id: "a", pass: false }]);
  const r = compare(run({ a: false, b: true }), head);
  assert.deepEqual([r.lost, r.gained, r.verdict], [0, 0, "same"]);
});

test("ids in only one run are an error, with the ids", () => {
  assert.throws(() => compare(run({ a: true, b: true }), run({ a: true, c: true })), /only in base: b.*only in head: c/s);
});

test("duplicate ids and bad rows are errors, with the line", () => {
  assert.throws(() => compare(run({ a: true }) + "\n" + run({ a: false }), run({ a: true })), /base line 2: duplicate id "a"/);
  assert.throws(() => compare('{"id":"a","pass":"yes"}', run({ a: true })), /base line 1: pass must be true or false/);
  assert.throws(() => compare("{nope", run({ a: true })), /base line 1: not JSON/);
  assert.throws(() => compare("", ""), /no rows/);
  assert.throws(() => compare("[{", run({ a: true })), /base: not a JSON array/);
  assert.throws(() => compare("\n\n" + run({ a: true }) + "\n{bad", run({ a: true })), /base line 4: not JSON/);
  assert.throws(() => compare('[{"id":"a","pass":true},{"id":"b"}]', run({ a: true })), /base item 2: pass must be/);
  assert.equal(compare("﻿" + run({ a: true }), run({ a: true })).verdict, "same");
});
