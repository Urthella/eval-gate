import { appendFileSync, readFileSync } from "node:fs";
import { compare } from "./gate.ts";
import { fewestFlips } from "./stats.ts";

const USAGE = "usage: node src/cli.ts BASE HEAD [--alpha 0.05]   (JSON lines or a JSON array of {id, pass})";

function main(argv: string[]): number {
  const i = argv.indexOf("--alpha");
  const alpha = i < 0 ? 0.05 : Number(argv[i + 1]);
  const files = i < 0 ? argv : argv.filter((_, j) => j !== i && j !== i + 1);
  if (files.length !== 2 || !(alpha > 0 && alpha < 1)) throw new Error(USAGE);
  const [base, head] = files.map((f) => {
    try {
      return readFileSync(f, "utf8");
    } catch {
      throw new Error(`can't read ${f}`);
    }
  });
  const r = compare(base, head, alpha);

  const pts = (x: number) => (x * 100).toFixed(1).replace(/^-(?=0.0$)/, "").replace("-", "−");
  const lines = [
    `## eval-gate: ${r.verdict}`,
    "",
    `Base passed ${r.base} of ${r.n}, head ${r.head}.`,
    `${r.lost} lost, ${r.gained} gained. McNemar exact p = ${r.p.toPrecision(2)} (alpha ${alpha}).`,
    `Head minus base: ${pts(r.delta)} points, 95% bootstrap interval ${pts(r.low)} to ${pts(r.high)}.`,
  ];
  if (r.verdict === "unclear")
    lines.push("", `The difference can't be told from noise. At alpha ${alpha} it takes at least ${fewestFlips(alpha)} changed answers, all one way, to tell.`);
  const report = lines.join("\n") + "\n";
  process.stdout.write(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
  return r.verdict === "worse" ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`eval-gate: ${(e as Error).message}`);
  process.exitCode = 2;
}
