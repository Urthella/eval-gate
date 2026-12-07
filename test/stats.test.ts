import { test } from "node:test";
import assert from "node:assert/strict";
import { mcnemar, bootstrap } from "../src/stats.ts";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} != ${b}`);

// Expected p-values are R's binom.test(min(b,c), b+c)$p.value.
test("mcnemar exact matches binom.test", () => {
  close(mcnemar(0, 6), 0.03125);
  close(mcnemar(6, 0), 0.03125);
  close(mcnemar(1, 9), 0.021484375);
  close(mcnemar(2, 2), 1);
  close(mcnemar(0, 0), 1);
  close(mcnemar(0, 5), 0.0625); // five disagreements can never reach 0.05
});

test("mcnemar stays finite on large counts", () => {
  // 2 * sum(choose(920, 0..400)) / 2^920, computed exactly with BigInt
  assert.ok(Math.abs(mcnemar(400, 520) / 8.549170923883777e-5 - 1) < 1e-9);
});

test("bootstrap of identical runs is a zero interval", () => {
  const pairs = Array.from({ length: 30 }, (_, i) => [i % 3 === 0, i % 3 === 0] as [boolean, boolean]);
  assert.deepEqual(bootstrap(pairs, 2000, 1), { delta: 0, low: 0, high: 0 });
});

test("bootstrap interval holds the observed delta and is repeatable", () => {
  const pairs: [boolean, boolean][] = [...Array(20).fill([true, true]), ...Array(10).fill([false, true]), ...Array(2).fill([true, false])];
  const a = bootstrap(pairs, 4000, 7);
  assert.equal(a.delta, 8 / 32);
  assert.ok(a.low > 0 && a.low < a.delta && a.high > a.delta, JSON.stringify(a));
  assert.deepEqual(bootstrap(pairs, 4000, 7), a);
});
