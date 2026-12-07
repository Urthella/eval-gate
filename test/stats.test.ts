import { test } from "node:test";
import assert from "node:assert/strict";
import { mcnemar, bootstrap, fewestFlips } from "../src/stats.ts";

// Exact two-sided binomial p from integer arithmetic, independent of the float code.
function exact(b: number, c: number): number {
  const n = BigInt(b + c), k = BigInt(Math.min(b, c));
  let term = 1n, sum = 0n;
  for (let i = 0n; i <= k; i++) { sum += term; term = (term * (n - i)) / (i + 1n); }
  return Math.min(1, 2 * Number((sum * 10n ** 40n) / 2n ** n) / 1e40);
}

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

test("mcnemar matches an exact integer sum, small and large", () => {
  for (const [b, c] of [[0, 1], [3, 7], [4, 12], [10, 20], [17, 40], [400, 520], [1000, 1080]]) {
    const want = exact(b, c);
    assert.ok(Math.abs(mcnemar(b, c) - want) <= 1e-9 * want, `${b}/${c}: ${mcnemar(b, c)} != ${want}`);
  }
});

test("fewest flips that can reach alpha", () => {
  assert.deepEqual([0.1, 0.05, 0.01].map(fewestFlips), [5, 6, 8]);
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
