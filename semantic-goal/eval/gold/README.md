# Gold set of the semantic-goal layer (evaluation only)

300 real user turns with their adjudicated goal circuits: a FIXED set, so that rule changes can be measured by program
(soplang-nlu `tests/benchmark/semantic-goal/gold-metrics.mjs`) and numbers stay comparable over time. Built on
2026-12-08 (soplang-nlu `docs/results/2026-12-08-gold-set/README.md`). **Never trained on**: the path has a folder named
`eval`; the rows left `../fresh/` and no 10% draw takes them.

| File | What it holds |
| --- | --- |
| `rows.csv` | One row per turn: `id`, `kind` (short, long, context), `source`, `source_id`, `origin`, `context`, `input`; `goal1` … `goalN` the gold circuit of each goal, in input order; `variants` (JSON `{goalK: [other acceptable circuits]}`); `decided_by` (JSON `{goalK: who decided}`); `owner_review` (why the owner should look at the turn, if any) |
| `owner-review.md` | The turns for the owner: goals the adjudicator was unsure about, and a seeded random 10% |
| `draw.json` | How the 300 were drawn |

Sources and licences: the same as `../fresh/<source>/` (WildChat-4.8M: ODC-BY 1.0; Arena Human Preference 140k:
CC-BY-4.0; HH-RLHF test files: MIT), see `../fresh/<source>/ATTRIBUTION.md` and `LICENSE`.

Query and task are both right for a request goal (settled case 18): the metrics accept either without a variant.
A new form version (a settled case that changes) is applied here by program or by hand, and the old version stays in git.
