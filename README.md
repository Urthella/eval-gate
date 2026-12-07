# eval-gate

A CI check for evals that fails a pull request only when the results got worse by more than noise.

You ran the same questions twice, once on `main` and once on the branch, and each question passed or
failed. Comparing the two totals hides what happened: a branch can lose four answers and gain four
others, and the total says nothing changed. eval-gate pairs the runs by question, counts the answers
that **flipped**, and asks whether that many flips one way could be chance (an exact McNemar test). It
also gives a 95% bootstrap interval for the size of the change.

```text
## eval-gate: unclear

Base passed 30 of 40, head 30.
2 lost, 2 gained. McNemar exact p = 1.0 (alpha 0.05).
Head minus base: 0.0 points, 95% bootstrap interval −10.0 to 10.0.

The difference can't be told from noise. At alpha 0.05 it takes at least 6 changed answers, all one way, to tell.
```

It has no dependencies and no Python: three small TypeScript files run by Node 24.

## Use it

In a workflow, after your eval has written both runs:

```yaml
- uses: Urthella/eval-gate@main   # pin a commit SHA in real use
  with:
    base: results/main.jsonl
    head: results/branch.jsonl
    alpha: "0.05"                  # optional
```

Or on the command line: `node src/cli.ts base.jsonl head.jsonl [--alpha 0.05]`

Each run is JSON lines (or a JSON array) of `{"id": "q01", "pass": true}`. Both runs must have the same
ids; a missing or duplicated id stops the check and names it, because a comparison over different
questions would mean nothing. Ids are compared as text, so `1` and `"1"` are the same question.

The action installs Node 24 with `actions/setup-node`, so later steps in the same job run on it too.
Put the gate in its own job if that matters.

| Verdict | Exit | When |
|---|---|---|
| `worse` | 1 | more answers lost than gained, and p < alpha |
| `better` | 0 | more gained than lost, and p < alpha |
| `unclear` | 0 | answers changed, but not enough to tell from chance |
| `same` | 0 | no answer changed |
| (empty) | 2 | the input was wrong; the message says how |

The report goes to stdout and the job summary; the action also sets `verdict` as an output.

## How many questions does it take?

Only flipped answers count, so the number of questions sets a hard floor:

| alpha | Fewest flips, all one way, that can be significant |
|---|---|
| 0.10 | 5 |
| 0.05 | 6 |
| 0.01 | 8 |

Below that floor the verdict is always `unclear`, however the totals look. It's worse than it sounds:
4 lost and 12 gained is eight more right answers and still p = 0.077; 10 lost and 20 gained is p = 0.099.

This is where it came from. In [mevzuat-agent](https://github.com/Urthella/mevzuat-agent) a local model
was allowed to move the marked line in each answer. Against the known right lines it fixed 2 marks and
broke 2: 19 right before and 19 after, and p = 1 says there was nothing to see. On a 28-question set a
gate should say that, instead of failing a branch or praising it over one question.

## What it doesn't do

- **Pass or fail only.** Scores on a scale need a different test (a paired permutation or t test).
- **It trusts that the questions are independent.** Five rewordings of one question count as five.
- **It doesn't see run-to-run noise.** If the model isn't deterministic, the same commit can flip answers
  against itself. Run `main` twice and compare it with itself: anything but `same` is noise you have in
  every comparison.
- **One test, one alpha.** A false `worse` on one eval is at most about 2.5% at alpha 0.05 (the test is
  two-sided and only one side fails). Gate on ten evals and one of them fails by chance up to about
  two times in ten. Lower the alpha or combine the evals.
- **The verdict follows McNemar, not the interval.** The interval says how big the change might be; it
  can miss zero while McNemar stays above alpha, and the verdict is then `unclear`.

## Prior work

The same idea exists in Python: [evalsig](https://github.com/vtensor/evalsig) (paired t, permutation,
bootstrap and McNemar, with a CI gate), [llmci](https://pypi.org/project/llmci/),
[cigate](https://pypi.org/project/cigate/) and [EvalFlow](https://github.com/Daeryss/evalflow). Use one
of those if you want more tests or already have Python in the job. eval-gate is the small version for
a JavaScript repo: one test and nothing to install in the job but Node.

## Checked

The p-values are tested against an exact binomial sum done in integer (BigInt) arithmetic, from 1 flip
up to 2,080; the bootstrap is seeded, so the same input gives the same interval. CI runs the tests, then the action itself on the examples:
noise passes and the regression fails.

```sh
npm ci && npm test
```

MIT
