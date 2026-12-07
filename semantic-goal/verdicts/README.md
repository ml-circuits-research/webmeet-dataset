# Semantic-goal verdicts: the cache of judgments

Every goal circuit a judge read, accepted or rejected, and every reference decision (what a pronoun, "the X", "one" or a
fragment means) a judge checked, is kept here, so that nothing is judged twice. It is a **cache**, not the labels: the
labels are the columns `goal1` … `goalN`, `typed`, `accepted_goals` and `refs` of the CSV files in
[`../train/`](../train/) and [`../eval/`](../eval/).

| Question | Answer |
| --- | --- |
| What is in a file | One JSON line per (input, context): `{"input", "context", "judgments": [...]}` |
| Which file | `0.jsonl` … `f.jsonl` (16 files): the first hex digit of the SHA-256 of the exact input, so every context of one input is in the same file |
| Why 16 | 4,614 judgments make 5.9 MB; 16 files keep each under 1.2 MB, with room to grow about twentyfold before a file reaches 25 MB |
| Order inside a file | Sorted by input, then context; a writer rewrites only the files it touches |
| Which judgment counts | For one goal (same core and judge rules), the newest: the latest `date`, then the later one in the list. A DeepSeek appeal comes after the local judge's verdict, so it counts |
| Who writes and reads | soplang-nlu `tests/benchmark/semantic-goal/judged-store.mjs` (over `lib/verdict-cache.mjs`): `local-wire-judge.mjs`, `run-official.mjs`, `train-by-judging.mjs`, `convert-types.mjs` |

## A judgment

`kind` says which:

| Kind | Fields |
| --- | --- |
| `goal` | `sop` (the goal circuit), `verdict` (`accepted`, `rejected`, `incomplete` = the judge did not answer for every wire), `grade` (`L8` when accepted, else the cause of the first wrong wire: `type`, `role`, `reference`, `missing`, `invented`, `grammar`, `form`, `link`, `other`, or `goal-merged`, `goal-split`, `goal-none`), `note`, `wires` (the verdict of each wire: `{id, ok, cause, words, why}`), `goal_ok`, `goal_cause`, `rules`, `source`, `appeal` (only on a DeepSeek appeal), `conversion` (only for a type conversion) |
| `reference` | `piece`, `word`, `decision` (`reference`, `definite`, `one-anaphora`, `fragment`), `chosen`, `chosen_at`, `count`, `where` and `means` (the judge's blind answer), `verdict`, `note`, `rules` (`reference-probe v1`), `source` |

Both have `judge` (short id), `run` (the run's name without its date) and `date`. The core of a goal is not stored:
the tools compute it again with `goalCore`. `rules` names the judge's rules: `judge-rules <hash>` (the first 12 hex
digits of the SHA-256 of the rules text, `tests/benchmark/semantic-goal/judge-rules.mjs`; `4391197806dc` knows six wire
types, `c0e2561f51ee` all twenty), `convert-types prompt v1`, `reference-probe v1`.

| Judge id | Judge |
| --- | --- |
| `qwen-wire` | The local judge Qwen4-35B-A3B (llama.cpp, thinking off, temperature 0), wire by wire |
| `ds-wire` | DeepSeek `deepseek-v4-1-flash-1017`, low effort, through Vibe: the appeal of a goal the local judge did not accept |

| Run | What it was |
| --- | --- |
| `semantic-goal-step1`, `-step2`, `-step3`, `semantic-goal-judge-cache` | The rules baseline on benchmark 1 and its fixes, one by one |
| `convert-types` | The type conversion of the labels (484 proposals, 360 accepted into the column `typed`) |
| `semantic-goal-mining` | Real examples of `declaration`, `answer` and `topic`, checked wire by wire |
| `oracle-hints`, `segmenter-hints` | The rules with perfect (oracle) and with predicted segmenter hints, evaluation only |
| `semantic-goal-official-s<seed>`, `rules2-semantic-goal-official-s<seed>` | Official semantic-goal benchmark runs |
| `train-by-judging-b<NNNN>` | Training rows made by judging our own outputs, batch by batch |

## History

Until 2026-12-07 the judgments were one file per run in `annotations/semantic-goal/judged/` (4,614 lines, 12.7 MB). On
2026-12-07 they were converted into this cache (soplang-nlu `tests/benchmark/migrate-layout-2026-12-07.mjs`, in git
history): every judgment kept (4,614), no repeats; the verdict that counts is the same for every goal and reference
(3,879 goals under three rule sets, 507 references; checked by digest).
