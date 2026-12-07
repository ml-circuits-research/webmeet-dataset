# What judges decided about syntax circuits

A formalizer reads one message and writes one circuit in the `syntax` schema of `soplang-nlu` (`soplang-nlu/docs/syntax-schema.md`, version 3). The circuit splits the message into clauses and nominals, gives every word one place, and ties the parts.

| Here | Content |
| --- | --- |
| `judged/` | Every circuit that a judge read, accepted or rejected, with the reason, and every circuit that a judge wrote. See its README. |
| `reference/` | Circuits rewritten by rule from the older `nlu` schema. No judge has read them in the `syntax` schema; they are kept for comparison and count nowhere. See its README. |

The files are written by the tools of `soplang-nlu/tests/benchmark/syntax/` and are not edited by hand.

## Where the labels are

The label of a message is the circuit that stands for it in this dataset. The labels are in `../../../syntactic/`, and nowhere else: the row of a message there holds its circuit in the `sop` cell, who wrote it in `source`, and how it was accepted in `accepted_by`. A message whose `sop` cell is empty has no label yet. See `../../../syntactic/README.md`.

A label is always a circuit that was accepted in the `syntax` schema, in one of three ways. The `accepted_by` cell says which:

| `accepted_by` | How the circuit was accepted | What this folder holds of it |
| --- | --- | --- |
| `judge` | A judge read it and accepted it. | The judge's line in `judged/`, with the judge's note. |
| `written` | A judge wrote it, because no formalizer's circuit was accepted for the message. | The line in `judged/`, with `source` "judge". |
| `agreement` | Formalizers that read the message from different sources wrote it alike, and no judge read it. | Nothing: the syntactic file is the only record. |

This folder used to hold a file `labels.jsonl` that repeated the labels, and lines in `judged/` that repeated the circuits settled by agreement. Both were removed on 2026-11-27, after a check that every one of them stood in the syntactic files. The tools compute what they need from the syntactic files: the core of a circuit, by which two circuits of one message are compared, is computed from the circuit when a message is looked up.

## How a label is set

1. A benchmark or a conversion round runs the formalizers over messages. A circuit equal to the label of its message needs no judge, whether a judge accepted that label or formalizers agreed on it.
2. In a conversion round, a circuit that formalizers of different families wrote alike is settled by agreement. A judge reads the other circuits and accepts or rejects each, and reads a random share of the agreed ones as a control. For a message that is left with no accepted circuit, a judge writes one.
3. When the results are published, the syntactic files are written:
   - `judge-publish.mjs`, for a benchmark run: every circuit a judge accepted in the run becomes the label of its message, whatever the row held before, also a circuit settled by agreement. Only the rows of these messages change.
   - `round.mjs write`, for a conversion round: the empty cells of the round's files are filled with the circuits the round settled.
   The same call writes into `judged/` what the judge decided.

A message has one label. When a judge accepts several circuits of one message in the same run, the label is the circuit most formalizers wrote, and among equals the first one in the judge's packets. The other accepted circuits stay in `judged/` as accepted: more than one reading of a message can be right, and a formalizer that writes one of them is not counted as wrong.

A syntactic file holds only the present label of each message. What a row held before is in the history of this repository.

## The verdict store of every judging tool (since 2026-12-07)

`judged/` is the only store of verdicts. Every tool that asks a judge about a circuit looks the circuit up here first,
by its text and its core, and writes its new verdicts here, one new file per run (soplang-nlu
`tests/benchmark/syntax/verdict-store.mjs`; command line `verdicts.mjs todo | lookup | add`; the official benchmark v4,
`hybrid-judge.sh` and the fitting scripts of the brainVSS selector and ensemble chooser use it). An accepted circuit that
differs from its row's variants becomes the row's next variant (`sop2`, `sop3`; L10) in `nlu/` or `syntactic/`,
except an acceptance of the local Qwen judge alone (a final verdict, but no variant: in the owner's scheme of 2026-12-06
only a DeepSeek acceptance of a Qwen rejection, or an acceptance of a stronger judge, becomes L10) and a text that is
evaluation only (real pieces of the official benchmarks, the real-segment dev set): their verdicts stay here only.

From 2026-11-29 to 2026-12-07 the verdicts were kept in side files of soplang-nlu instead. On 2026-12-07 they were moved
here by soplang-nlu `tests/benchmark/syntax/migrate-side-verdicts.mjs` (idempotent; a verdict already here for the same
text and core with the same decision is not written again). The files it added:

| File in `judged/` | Verdicts of | Judge |
| --- | --- | --- |
| `2026-11-29-nlu-benchmark` | the NLU benchmark of 2026-11-29 | Codex `gpt-6.2-sol` |
| `2026-11-29-long-texts-codex` | the held-out long texts | Codex |
| `2026-11-30-official-1` | official benchmark v1, seed 1 | Codex `gpt-6.2-sol` |
| `2026-12-01-e7b` | readings of the brainVSS e7b experiment | Codex |
| `2026-12-03-public-prompts`, `-opus-low` | public prompts, whole and segmented | Codex; Claude Opus (low effort) |
| `2026-12-03-first-reading` | first-reading live candidates | Codex |
| `2026-12-04-official-2-codex`, `-opus-low` | official benchmark v2, seed 2, with its real turns | Codex (rubric `af788036606f`); Claude Opus (low), the agreement check of that run |
| `2026-12-04-official-3-codex` | official benchmark v3 before the one-judge protocol | Codex `gpt-6.2-sol` |
| `2026-12-04-real-segments-dev` | the real-segment dev set (evaluation only) | Codex |
| `2026-12-05-one-judge` | official v3 judged again by one judge (majority of 3 votes where a vote flipped) | DeepSeek `deepseek-v4-1-flash-1017`, effort low, `rules.md` |
| `2026-12-05-ceiling`, `2026-12-05-qa-formaliser` | the label-ceiling study; the question-answer formaliser pilot | DeepSeek |
| `2026-12-06-reranker`, `-ensemble-chooser`, `-ensemble-c22` | candidates of the first-reading selector and ensemble chooser fits (real-segment fitting texts) and their official reads | DeepSeek |
| `2026-12-06-long-piece-cuts`, `-c22-pretrained-seg`, `-short-cuts-abbr`, `-small-fixes-stack` | official v3 reads of those experiments | DeepSeek |
| `2026-12-06-official-4-s230325456` | official benchmark v4, first seed | local Qwen judge, its rejections once to DeepSeek |
| `2026-12-06-noise-revisit`, `2026-12-07-c24` (and later numbered parts) | c23 and c24 (selector, chooser, official) | local Qwen judge (`local qwen4-35b-a3b, local-judge default settings`), its rejections once to DeepSeek |
| `2026-12-06-packets-recovered` | DeepSeek packet verdicts that no resolved file kept (majority of the votes of a pair) | DeepSeek |
| `2026-12-06-unions-recovered` | verdicts found only in the unions that later runs assembled | as named on each line |

`judge` on each line names the judge as above; `source` names the reader(s) that wrote the circuit when the work file
recorded it, else `unrecorded`. Where a verdict of the one-judge protocol (2026-12-05 on) disagrees with an earlier Codex
or Claude verdict on the same circuit, its line names that file in `supersedes`: the circuit was judged again under the
new rules. Other disagreements (two verdicts of the same protocol) keep both lines; the first file by name counts.

Not moved, on purpose: judge calibration experiments (other models and prompt versions measured against verdicts
already here: Vibe GLM and Mistral, Claude and Sonnet audits, the local-judge prompt development of 2026-12-06), blind
comparisons of pipelines by slot (no circuit per verdict), copies of run folders (snapshots), the model answer cache of
the local judge, and the semantic-goal layer.

**File size.** No file of `judged/` is larger than 25 MB (GitHub refuses files over 100 MB). A large run is written as several files (`<run>.jsonl`, `<run>.2.jsonl`, ...; `tests/benchmark/syntax/verdict-store.mjs`, `MAX_FILE_BYTES`). The two Codex bulk files of 2026-11-29 (81 and 97 MB) were split on 2026-12-07 into `2026-11-29-codex-remaining.p01-p04.jsonl` and `2026-11-29-codex-remaining-2.p01-p04.jsonl`; the one record that named the old file in `supersedes` now names its part.
