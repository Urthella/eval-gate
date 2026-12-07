import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const cli = (args: string[], env: Record<string, string> = {}) =>
  spawnSync(process.execPath, ["src/cli.ts", ...args], { encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: "", ...env } });

test("a regression exits 1 and says what was lost", () => {
  const r = cli(["examples/base.jsonl", "examples/head-worse.jsonl"]);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /worse/);
  assert.match(r.stdout, /8 lost, 0 gained/);
});

test("noise exits 0 and says the gate can't tell", () => {
  const r = cli(["examples/base.jsonl", "examples/head-noise.jsonl"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /unclear/);
  assert.match(r.stdout, /at least 6 changed answers/);
});

test("the report goes to the job summary when there is one", () => {
  const file = join(mkdtempSync(join(tmpdir(), "eval-gate-")), "summary.md");
  cli(["examples/base.jsonl", "examples/head-worse.jsonl"], { GITHUB_STEP_SUMMARY: file });
  assert.match(readFileSync(file, "utf8"), /8 lost, 0 gained/);
});

test("bad input exits 2 with the reason", () => {
  const r = cli(["examples/base.jsonl", "examples/missing.jsonl"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /missing\.jsonl/);
  assert.equal(cli(["examples/base.jsonl"]).status, 2);
  assert.equal(cli(["examples/base.jsonl", "examples/head-worse.jsonl", "--alpha", "2"]).status, 2);
});
