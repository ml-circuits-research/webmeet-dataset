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
| `rows.form-2026-12-11.csv` | The same turns with the goals in the current form: `rows.csv` converted by soplang-nlu `tests/benchmark/semantic-goal/gold-convert.mjs` to form.md as of 2026-12-11 (settled cases 2, 6, 8, 27, 32-38 by program, the hand fixes below). Two more columns: `form_version` (form.md commit and date) and `conversion` (per goal: the old goals it comes from, the cases applied, notes; dropped goals). The metrics read this file; `rows.csv` stays as the older form |
| `hand-fixes.form-2026-12-11.jsonl` | The goals changed by hand in that conversion, each with its settled case and a one-line reason (artifacts named on soplang-nlu's 2026-12-11 results pages) |

Sources and licences: the same as `../fresh/<source>/` (WildChat-4.8M: ODC-BY 1.0; Arena Human Preference 140k:
CC-BY-4.0; HH-RLHF test files: MIT), see `../fresh/<source>/ATTRIBUTION.md` and `LICENSE`.

Query and task are both right for a request goal (settled case 18): the metrics accept either without a variant.
A new form version (a settled case that changes) is applied here by program or by hand into a new file `rows.form-<date>.csv`
beside the older ones (soplang-nlu `docs/results/2026-12-11-gold-conversion/`).
