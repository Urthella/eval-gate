import { bootstrap, mcnemar } from "./stats.ts";

export type Verdict = "worse" | "better" | "unclear" | "same";

/** Reads one run: JSON lines or a JSON array of {id, pass}. */
function read(text: string, name: string): Map<string, boolean> {
  const t = text.replace(/^﻿/, "");
  const array = t.trimStart().startsWith("[");
  const where = array ? "item" : "line";
  const rows: [unknown, number][] = array
    ? parseArray(t, name).map((r, i) => [r, i + 1])
    : t.split(/\r?\n/).flatMap((line, i) => {
        if (!line.trim()) return [];
        try {
          return [[JSON.parse(line), i + 1] as [unknown, number]];
        } catch {
          throw new Error(`${name} line ${i + 1}: not JSON`);
        }
      });
  const out = new Map<string, boolean>();
  for (const [row, line] of rows) {
    const { id, pass } = (row ?? {}) as { id?: unknown; pass?: unknown };
    if (typeof id !== "string" && typeof id !== "number") throw new Error(`${name} ${where} ${line}: id must be a string or number`);
    if (typeof pass !== "boolean") throw new Error(`${name} ${where} ${line}: pass must be true or false`);
    if (out.has(String(id))) throw new Error(`${name} ${where} ${line}: duplicate id ${JSON.stringify(String(id))}`);
    out.set(String(id), pass);
  }
  if (!out.size) throw new Error(`${name}: no rows`);
  return out;
}

function parseArray(text: string, name: string): unknown[] {
  try {
    return JSON.parse(text) as unknown[];
  } catch {
    throw new Error(`${name}: not a JSON array`);
  }
}

export function compare(baseText: string, headText: string, alpha = 0.05) {
  const base = read(baseText, "base");
  const head = read(headText, "head");
  const onlyBase = [...base.keys()].filter((id) => !head.has(id));
  const onlyHead = [...head.keys()].filter((id) => !base.has(id));
  if (onlyBase.length || onlyHead.length)
    throw new Error(`the runs must cover the same ids\nonly in base: ${onlyBase.join(", ") || "-"}\nonly in head: ${onlyHead.join(", ") || "-"}`);

  const pairs = [...base].map(([id, b]) => [b, head.get(id)!] as [boolean, boolean]);
  const lost = pairs.filter(([b, h]) => b && !h).length;
  const gained = pairs.filter(([b, h]) => !b && h).length;
  const p = mcnemar(lost, gained);
  const { delta, low, high } = bootstrap(pairs, 10_000, 1);
  const verdict: Verdict = !lost && !gained ? "same" : p >= alpha ? "unclear" : lost > gained ? "worse" : "better";
  return {
    verdict, n: pairs.length, lost, gained, p, alpha, delta, low, high,
    base: pairs.filter(([b]) => b).length,
    head: pairs.filter(([, h]) => h).length,
  };
}
