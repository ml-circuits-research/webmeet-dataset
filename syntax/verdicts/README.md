# Syntax verdicts: the cache of judgments

Every time a judge (a large language model, or a person) read a syntax circuit of a message and said "right" or
"wrong", the judgment is kept here. It is a **cache**: a reader's circuit that was judged once is never sent to a judge
again. It is **not** the labels: the labels are the `sop`, `sop2`, `sop3` columns of the CSV files in
[`../train/`](../train/) and [`../eval/nlu/`](../eval/nlu/), and they hold only correct readings.

| Question | Answer |
| --- | --- |
| What is in a file | One JSON line per message text, with every judgment of that text, right and wrong |
| Which file | `00.jsonl` … `ff.jsonl` (256 files): the first two hex digits of the SHA-256 of the exact text |
| Why 256 | 746,351 judgments make 581 MB; 256 files keep each near 2.3 MB (GitHub refuses files over 100 MB and warns over 50 MB), with room to grow about tenfold |
| Order inside a file | Lines sorted by text, so a change shows as a small diff; a writer rewrites only the files of the texts it touches |
| Which judgment counts | For one reading (its core), the newest: the latest `date`, and of the same date the later one in the list |
| Who writes | soplang-nlu `tests/benchmark/syntax/verdict-store.mjs` and `lib.mjs` (`writeRegistryLines`), over `lib/verdict-cache.mjs` |
| Who reads | Every judging tool first (so nothing is judged twice), the official benchmark v4, the training-data builders of rVSS and brainVSS (rejected readings are their negatives) |

## One line

```json
{"text": "move the cat next to the dog",
 "judgments": [
  {"sop": "@c1 syntax.clause …", "verdict": "rejected", "grade": "L3", "note": "'next to' starts at 'cat'",
   "judge": "sol", "run": "codex-remaining", "source": "spacy", "date": "2026-11-29"},
  {"sop": "@c1 syntax.clause …", "verdict": "accepted", "grade": "L8", "note": "",
   "judge": "ds", "run": "official-4-s53835861", "source": "brainvss", "date": "2026-12-07"}]}
```

| Field | Meaning |
| --- | --- |
| `sop` | The circuit the judge read, in normal form (wires renamed and ordered; soplang-nlu `normalForm`) |
| `verdict` | `accepted` or `rejected` |
| `grade` | `L8` when accepted; when rejected, the first failing level: L1 wrong clause, L2 a content word held as a discourse word, L3 words in the wrong wire or a wrong tie, L4 a statement the message does not make, L5 a missing clause, L6 something left untied |
| `note` | The cause, in one sentence, quoting the words of the message |
| `judge` | Short id of the judge (table below) |
| `run` | The run that asked, without its date (run name = `<date>-<run>`; table below) |
| `source` | The reader(s) that wrote the circuit, joined by `+`; `judge` when the judge wrote it; `unrecorded` when nobody noted it |
| `date` | The day of the judgment |

The core of a circuit (what it says, with wire names and order set aside) is **not stored**: the tools compute it again
with `coreOf` when they read a line. Two circuits of one message are the same reading when their cores are equal.

## Short ids of the judges

| Id | Judge |
| --- | --- |
| `opus` | Claude Opus (`claude-opus-5-5`), the judges' rules of `tests/benchmark/syntax/rules.md` |
| `opus-low` | Claude Opus at low effort (agreement checks of 2026-12-03 and 2026-12-04) |
| `agreement` | No judge: readers of different families wrote the same circuit (kept from the first rounds) |
| `sol` | Codex `gpt-6.2-sol` (bulk judging of 2026-11-28 to 2026-11-30) |
| `sol-codex` | Codex `gpt-6.2-sol`, named "(codex)" by the runs of 2026-11-29 to 2026-12-04 |
| `sol-medium` | Codex `gpt-6.2-sol`, medium effort (official benchmark v3, real-segment dev set) |
| `ds` | DeepSeek `deepseek-v4-1-flash-1017`, low effort, through Vibe, rules.md |
| `ds-1205` | The same, with the rules of 2026-12-05 (the one-judge protocol: majority of 3 votes where a vote flipped) |
| `ds-plain` | DeepSeek `deepseek-v4-1-flash-1017`, settings not recorded |
| `ds-appeal` | DeepSeek as above, judging a circuit the local Qwen judge rejected (its verdict is final) |
| `qwen` | The local judge Qwen4-35B-A3B, default settings of `tests/benchmark/syntax/local-judge/judge.mjs` |
| `qwen-r1` | The local judge Qwen4-35B-A3B, round 1 settings |

A judge not in this table is written with its whole name; add it here and in `lib/verdict-cache.mjs` (`JUDGES`).

## Runs

A run id is the run's name without its date. The families:

| Runs | What they were |
| --- | --- |
| `agreement-<tab>__<file>`, `agreement2-…`, `agreement3-…`, `round` (2026-11-27) | The first conversion rounds of the WebMeet files: controls of readers' agreement and the judge's verdicts |
| `benchmark-random`, `vss-fixed-sample`, `rejudge-*` (2026-11-27) | The first benchmarks; `rejudge-*` judged circuits again after the rules changed |
| `fresh-a` … `fresh-f`, `h2h-general`, `hard-half-level4`, `levels-*`, `label-conflicts`, `codex-l3-pass1..3` (2026-11-28) | Fresh samples, head-to-head runs and level studies |
| `bulk-general-*`, `codex-remaining`, `codex-remaining-2`, `codex-ruleb-check`, `fresh-f-four-readers`, `brainvss-r0b`, `nlu-benchmark`, `long-texts-codex` (2026-11-29) | The bulk judging of `train/general/` and the first NLU benchmark |
| `official-1`, `official-2-*`, `official-3-codex`, `official-4-s<seed>` | The official benchmarks v1 to v4 (`s<seed>` is the draw) |
| `bulk-general-pick-check`, `e7b`, `first-reading`, `public-prompts*`, `real-segments-dev` (2026-11-30 to 2026-12-04) | Checks of provisional picks, brainVSS experiments, public prompts, the real-segment dev set |
| `one-judge`, `ceiling`, `qa-formaliser` (2026-12-05) | The one-judge protocol over official v3, the label-ceiling study, the question-answer formaliser pilot |
| `reranker`, `ensemble-*`, `long-piece-cuts`, `c22-pretrained-seg`, `short-cuts-abbr`, `small-fixes-stack`, `noise-revisit`, `c24`, `oracle-hints-syntax` | Fits and official reads of brainVSS experiments (selector, chooser, cuts) |
| `packets-recovered`, `unions-recovered` (2026-12-06) | Verdicts recovered from judge packets and run unions that no other file kept |

Each run's report is in soplang-nlu `eval-results/<date>-<run>/` when it has one.

## How judgments become labels

| Case | What happens |
| --- | --- |
| A judge accepts a reading that differs from the row's label | It becomes the row's next variant (`sop2`, `sop3`, "L10"), up to three readings per row; the judgment stays here too |
| A judge accepts the label itself | Nothing changes in the CSV |
| A judge rejects a reading | It stays only here: a negative example for the brainVSS selector and chooser, and never sent to a judge again |
| The text is evaluation only (a piece of the real turns, the real-segment dev set) | Its judgments stay only here; no CSV row is changed |

## History

Until 2026-12-07 the judgments were one file per run in `annotations/syntax/v1/judged/` (746,247 lines, 958.5 MB),
where a re-judgment named the line it replaced (`supersedes`) and otherwise the first file by name counted. On
2026-12-07 they were converted into this cache by soplang-nlu `tests/benchmark/migrate-layout-2026-12-07.mjs` (in
git history): every judgment kept, `core` and `supersedes` dropped, 28 exact repeats collapsed, and 132 judgments that
only work files of soplang-nlu still held were added (108 Codex verdicts of `codex-remaining`, 24 Qwen rejections of
`noise-revisit` before their DeepSeek appeal). Same-day judgments were ordered so that the one that counted still
counts. Checked: 743,545 readings before and after; the counting judgment is the same for all but 25 readings, where
a later DeepSeek judgment (2026-12-06, `reranker`, `ensemble-chooser`, `unions-recovered`; 2026-12-01 `e7b`) disagrees
with an earlier one that counted under the first-file rule.
