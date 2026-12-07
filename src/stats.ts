/** Two-sided exact McNemar test: b and c are the pairs where only one run passed. */
export function mcnemar(b: number, c: number): number {
  const n = b + c;
  const k = Math.min(b, c);
  let log = -n * Math.LN2; // log P(X = 0), X ~ Binomial(n, 1/2)
  let tail = 0;
  for (let i = 0; i <= k; i++) {
    tail += Math.exp(log);
    log += Math.log((n - i) / (i + 1));
  }
  return Math.min(1, 2 * tail);
}

/** The fewest flips, all one way, that can give p < alpha. Fewer can never be significant. */
export function fewestFlips(alpha: number): number {
  let n = 1;
  while (mcnemar(0, n) >= alpha) n++;
  return n;
}

/** Paired bootstrap of head's pass rate minus base's, with a 95% percentile interval. */
export function bootstrap(pairs: [base: boolean, head: boolean][], rounds: number, seed: number) {
  const n = pairs.length;
  const diff = pairs.map(([b, h]) => Number(h) - Number(b));
  const random = mulberry32(seed);
  const deltas = new Float64Array(rounds);
  for (let r = 0; r < rounds; r++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += diff[Math.floor(random() * n)];
    deltas[r] = sum / n;
  }
  deltas.sort();
  return {
    delta: diff.reduce((a, d) => a + d, 0) / n,
    low: deltas[Math.floor(0.025 * (rounds - 1))],
    high: deltas[Math.ceil(0.975 * (rounds - 1))],
  };
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
