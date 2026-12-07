# nvbench-train: chart requests for training

Chart requests of nvBench ("Show a bar chart of X, and group by attribute Y", "bin the date by month", "sort in desc
by ..."), added on 2026-12-01 because the training set had no text of this kind. The held-out `syntax/eval/nlu/nvbench/` stays
held out: no request of this folder is a phrasing of a chart that has a phrasing there.

| Field | Value |
| --- | --- |
| Source | nvBench (Tsinghua Database Group) |
| URL | https://github.com/TsinghuaDatabaseGroup/nvBench (`NVBench.json`, field `nl_queries`) |
| Licence | MIT. README: "nvBench is available under the [MIT license](https://opensource.org/licenses/MIT)." |
| Citation | Luo et al., 'Synthesizing Natural Language to Visualization (NL2VIS) Benchmarks from NL2SQL Benchmarks', SIGMOD 2021 |
| Imported | 2026-12-01, for training |
| Rows | 2,991 in 30 files of at most 100 rows |

The requests are synthesized from Spider questions, not typed by users, and many read awkwardly ("Give me a histogram
for what is the code of each role ..."). They are kept as they are.

## What was taken

nvBench has 7,247 charts with 25,762 phrasings in all. The choice (seed `nvbench-train-2026-12-01`, no language model):

1. **Held-out charts left out whole.** A chart (an nvBench key) with any phrasing in `syntax/eval/nlu/nvbench/` is left out with
   all its phrasings, since they are paraphrases of a held-out request: 1,031 charts, 4,490 phrasings.
2. **Known texts left out.** A text already in `syntax/eval/nlu/` (any folder), `syntax/train/` or `legacy/` is left out, compared
   exactly, after lowercasing and collapsing spaces, and up to case, spaces and punctuation. After step 1 none was
   left. The texts were checked again just before the files were written.
3. Duplicates (up to case, spaces and punctuation) and texts over 300 characters are left out.
4. As in the other imports, a text the symbolic-spell checker (strategy `trained-model`) would change is left out
   (399 phrasings).
5. **Spread.** Chart types take turns; within a type, databases take turns; one phrasing per chart. 3,000 requests
   were chosen: Bar 2,147, Pie 323, Line 211, Stacked Bar 177, Scatter 113, Grouping Scatter 27, Grouping Line 2 (the
   small types are exhausted after step 1), from all 152 databases.

## How it was labelled

The same procedure as the labels of `syntax/eval/nlu/` (`soplang-nlu/eval-results/2026-11-29-nlu-codex/`), with the same prompt and
rules files:

| Step | Command | Result |
| --- | --- | --- |
| Write | `soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs <part> --rows 100`, at most 3 Codex processes | 3,000 of 3,000 circuits pass `validateSyntax(text, sop).valid` |
| Self-check | `nlu-label.mjs judge-parts`, then `judge-batch.mjs <part>.judge.csv --mode full --rows 100` | 2,991 judged: 2,809 accepted (L8), 182 rejected, each with a valid correction; 9 with no verdict |
| Keep | | the accepted circuit, or the judge's correction; the 9 rows with no verdict are left out |

The model was `gpt-6.2-sol` at medium effort, for the writer and the judge. `source` and `accepted_by` are `codex`.
The self-check is the same model judging its own circuits, so it is not an independent measure of quality.

The work files (the chosen requests, the Codex parts, circuits, verdicts and logs, and the selection and build scripts)
are local, in `imported/_work/nvbench-train/`, not in git.
