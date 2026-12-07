# Semantic-goal labels · draft 1

This folder holds the dataset of the semantic-goal layer of `soplang-nlu`. The layer reads a new text of a session
together with what was said before, and writes what was understood: one circuit for each thing the user stated or
asked, without the grammar of the language and with every reference decided. The form and its rules are explained in
`soplang-nlu/docs/semantic-goal/README.md`; the declaration is `soplang-nlu/schemas/semantic-goal/schema.sop`. The
form is a draft under discussion with the owner and can still change.

## The columns

| Column | Contents |
| --- | --- |
| `context` | What was said earlier in the session, as plain text. Messages are separated by an empty line. A message that starts with `system:` or `response:` has that role; every other message is a request of the user. Empty at the start of a session. |
| `input` | The new text of the user, as plain text. |
| `goal1` … `goalN` | One circuit per cell. Its first wire, `@g1`, is the goal (`semantic-goal.info`, `query`, `task`, `constraint`, `expressive` or `attachment`). Then come the wires of its things, then the goals it names in `given` and `depends`. Empty cells fill the row up to the widest row of the file. |

A session of several turns is several rows: the `context` of a row is the text of the earlier turns.

## What is here

| File | Contents |
| --- | --- |
| `benchmark-1/0001.csv` | 100 held-out real rows, written and judged circuits; evaluation only (see below). |
| `train/` | Training rows written by Codex and accepted by a judge; see "Training rows". |
| `seed/0001.csv` | 26 rows (41 circuits) written by hand on 2026-12-04 to fix the form by example: a reference decided across turns, a word problem, a task with constraints, a standing constraint, an attachment before and after its instruction, an undecided reference, a reminder with an inner task, a fragment completed from the earlier question, new and known things, a dependence between requests, a passive, a possessive, a system and a response message, a condition, an expressive, joined names, a yes-or-no question, a necessity. The texts are invented placeholders; labelled real sessions will replace them. |

## The parts

| Folder | What it is |
| --- | --- |
| `seed/` | Hand-written rows that fix the form by example. |
| `train/` | Training rows: circuits written by Codex (`gpt-6.2-sol`) and accepted by a judge (Codex, `judge.mjs`). |
| `benchmark-1/` | Held-out rows for evaluation only; never used for training. |
| `real-pending/`, `real-pending-eval/` | Real user texts not labelled yet; the second is held out. |
| `official-eval/` | Held-out real turns with goal circuits accepted by the official benchmark; evaluation only (see "Accepted goals of the official benchmark"). |

## Training rows

`train/<source>/NNNN.csv` holds real sessions from `real-pending/` (rows with and without context);
`train/sentences/<source>/NNNN.csv` holds single sentences of `../syntactic/general/` that have an accepted syntax
circuit (accepted by agreement, by a judge, or written by a judge) and hold a linking word whose role the rules cannot
decide ("in", "for", "with", "by", "around", …). **The sentence rows have no context**: they teach roles and types,
not references across turns or links between goals of a session; those come from the rows of `real-pending/`.

Columns: `context`, `input`, `goal1` … `goalN` as above, then four more columns after the goal columns:

| Column | Contents |
| --- | --- |
| `written_by` | Who wrote the circuits: `codex-gpt-6.2-sol`, or `goal-rules-d4cecdd` (the rules baseline `soplang-nlu/strategies/goal-rules` at commit `d4cecdd`). |
| `accepted_by` | Who accepted every goal of the row: `codex-gpt-6.2-sol` (the judge of `soplang-nlu/tests/benchmark/semantic-goal/judge.mjs`). |
| `rules` | The `soplang-nlu` commit of the judge's rules under which the goals were accepted. The owner changed the form on 2026-12-04 at 18:49 and 19:03 (`7873104`, `e7511f0`: settled cases 18 to 21); rows accepted under `2bd2b84` follow the earlier rules and are to be judged again. |
| `source_id` | The `source_id` of the row in `real-pending/`; for sentence rows of `real-segments/`, the upstream id from `../syntactic/general/real-segments/sources.jsonl` (rows appended from 2026-12-04 evening); empty for the other sentence rows. |

**Converted rows (2026-12-04, owner: no linking word is a key).** The rows of `train/`, `seed/` and `benchmark-1/`
were written when an undecided linking word could stay as its own key (`for=`, `of=`, `in=`, `until=`, …). They were
converted to the form of `soplang-nlu/docs/semantic-goal/form.md`, settled case 23 (every link a standard role; order
and position as `relation=` on the thing's wire) by `soplang-nlu/tests/benchmark/semantic-goal/relations.mjs`. The
last column `converted` says how a row was changed, so it can be judged again: `relation` (a relation word, by the
mechanical rule), `rule-role` (a word with one role in `worlds/en.goal/linking.sop`: `per` -> `rate`, `than` ->
`standard`, `about` -> `topic`, …), `deepseek-role` (a word with several meanings, its role chosen by DeepSeek from a
closed list), joined by `|`; empty for a row that held no linking-word key. The run, the rule and the counts are in
`soplang-nlu/eval-results/2026-12-04-semantic-goal-relations/README.md`. Running `store-train.mjs` again writes
`train/` from the run folders, without the conversion: convert again after it.

**Rows appended without rewriting (2026-12-04 evening).** 317 sentence rows written by the rules baseline, checked by
DeepSeek and accepted by Codex (`soplang-nlu/eval-results/2026-12-04-semantic-goal-route2/`) were added by
`soplang-nlu/tests/benchmark/semantic-goal/append-train.mjs`, which fills the last file of a folder and continues the
numbering, so the conversion above stays. They were written in the form without linking-word keys (every goal passes
the current form check), so their `converted` is empty. `train/` now holds 4,459 rows (4,142 + 317).

**Types converted, 2026-12-07.** Two columns after `converted`: `typed` (JSON, `{"goalN": circuit}`: the goals whose
goal wire got one of the 20 wire types of `soplang-nlu/docs/semantic-goal/README.md` by rule and was accepted by the
local Qwen judge) and `typed_note` (JSON, the proposals the judge rejected, with its reason). Read a goal from `typed`
when it is there. Every verdict is in `../annotations/semantic-goal/judged/2026-12-07-convert-types.jsonl`.

**Rows mined for the types with no label yet (2026-12-07, step 3).** 5 rows at the end of `train/oasst2/0009.csv`:
real oasst2 turns (training split only) found by cue words and position (`soplang-nlu/tests/benchmark/semantic-goal/mine-types.mjs`):
1 `topic` ("By the way, …"), 1 `declaration` ("I choose 2."), 3 `answer` (a turn right after an assistant reply that
asked something). Their context ends with that reply as a `response:` message (its blank lines made single line breaks,
so it stays one message). `written_by` = `goal-rules-df2ed01`, `accepted_by` = `qwen4-35b-a3b (local, wire by wire)`,
`rules` = `judge-rules c0e2561f51ee` (the judge's rules, `soplang-nlu/tests/benchmark/semantic-goal/judge-rules.mjs`).
Every goal of these rows was accepted wire by wire; the verdicts of all 92 mined rows, accepted or not, are in
`../annotations/semantic-goal/judged/2026-12-07-semantic-goal-mining.jsonl`.

**Rows made by judging (2026-12-07 on, `train/by-judging/<source>/NNNN.csv`).** Training rows for the semantic-goal
heads of syntacticSegmenter (act type, reference, person or group), made by judging our own outputs, not by writing
labels in advance (owner, 2026-12-07). Real user turns of the training side only (OpenAssistant oasst2 trees outside the
held-out 10%, with at most the two earlier user turns and the last 600 characters of the assistant reply before the turn
as a `response:` message, "[…] " marking a cut; WildChat-1M training turns of
`../syntactic/general/real-turns-pending/wildchat/`, no context), never an evaluation text. They are read by brainVSS
and the rules `soplang-nlu/strategies/goal-rules`; the rules' goal circuits are judged wire by wire by the local Qwen
judge, a goal Qwen did not accept goes once to DeepSeek, and the reference decisions are probed by the local judge.
Tool: `soplang-nlu/tests/benchmark/semantic-goal/train-by-judging.mjs`; counts per batch:
`soplang-nlu/eval-results/2026-12-07-train-by-judging/`. Every verdict, accepted or not, is in
`../annotations/semantic-goal/judged/<date>-train-by-judging-bNNNN.jsonl`. Columns, after `context`, `input`,
`goal1` … `goalN`:

| Column | Contents |
| --- | --- |
| `goal1` … `goalN` | Only the **accepted** goal circuits of the row (in the 20 types). A rejected goal is not training data and is not here. |
| `written_by` | `goal-rules-<commit>` (the rules at that soplang-nlu commit). |
| `accepted_by` | The judges whose acceptance the goals have: `qwen4-35b-a3b (local, wire by wire)` and/or `deepseek-v4-1-flash-1017 (appeal, wire by wire)`. |
| `rules` | The judge's rules, `judge-rules <hash>`. |
| `source_id` | The oasst2 message id or the WildChat conversation hash. |
| `converted`, `typed`, `typed_note` | Empty (the circuits are already in the current form and types). |
| `complete` | `1` when every goal the rules wrote for the row was accepted (the goal columns are the whole reading); `0` when some were rejected and left out (or the row has none), so a word without a goal is not "no goal". |
| `refs` | JSON list of the reference decisions of the rules on this input that the judge accepted and whose place agrees with the judge's blind answer: `{piece, kind, word, n, refers, where, antecedent}`. `piece` is the sentence of the input (found by text), `kind` `reference` (a pronoun), `definite` ("the X"), `one-anaphora` or `fragment`, `n` the occurrence of `word` in that piece (1 = first), `refers` `same` (the thing is named in the same piece), `outside` (another sentence, an earlier message, or not in the shown text) or `none` (no referent: "it" in "it rains"); `where` the judge's blind answer (`same`, `sentence`, `message`, `outside`, `none`), `antecedent` the thing chosen when `refers` is `same`. |

A row is written when it has at least one accepted goal or one usable reference decision; it is never written twice
(same `context` and `input` as a row of `train/`).

In the other folders of `train/`, a row is kept only when every goal passes the form check of `soplang-nlu/lib/semantic-goal.mjs` and the judge accepts
every goal. The rows left out are listed with the reason in `train/left-out.jsonl` (found by their text). The files
are written anew from the run folder by `soplang-nlu/tests/benchmark/semantic-goal/store-train.mjs`; the writing,
judging and counts are in `soplang-nlu/eval-results/2026-12-04-semantic-goal-train/README.md`. No input of
`benchmark-1/` or `real-pending-eval/` is in `train/` (checked by text when the files are written). The writer follows
the provisional "Settled cases" of `soplang-nlu/docs/semantic-goal/form.md`; if the owner changes one of them, the
rows it touches must be written again.

## Benchmark 1: held out, evaluation only

`benchmark-1/0001.csv` holds 100 real rows with goal circuits written by Claude Opus following the specification and judged by Codex
(`gpt-6.2-sol`), in the columns of the seed
(`context`, `input`, `goal1` … `goalN`). **Evaluation only:** nothing may be trained or tuned on these rows. They come
from held-out text only: 40 long inputs (100 words or more, 15 of them 300 or more) and 30 medium inputs (20 to 99
words) from the 1,600 held-out real turns of `soplang-nlu/eval-results/2026-12-04-official-2/real/` (WildChat-1M,
MT-Bench, IFEval, OpenAssistant oasst2, GSM8K; ARC left out for its share-alike licence), and 30 rows with a context
from the held-out `real-pending-eval/oasst2`. Rows that hold a credential or contact details, and rows whose input is
also in `real-pending/`, are left out. The rows were drawn by `soplang-nlu/tests/benchmark/semantic-goal/sample.mjs`
(fixed seed; a later batch skips every input of a `benchmark-*` folder), the circuits were turned into rows by
`write-rows.mjs` beside it, and judged by `judge.mjs` there. Verdicts, disputes and the measurement of the rules
baseline: `soplang-nlu/eval-results/2026-12-04-semantic-goal-1/`. The licences are those of the sources: see
`real-pending-eval/*/ATTRIBUTION.md` and `soplang-nlu/eval-results/2026-12-04-official-2/real/sources/`.

## Accepted goals of the official benchmark (evaluation only)

The official semantic-goal benchmark (`soplang-nlu/tests/benchmark/semantic-goal/run-official.mjs`) draws a fresh 10%
of the held-out real rows at every run, has the goal circuits of the rules judged, and saves every accepted circuit that
is no label of its row yet in the column **`accepted_goals`** of the row: a JSON list of goal circuits, each accepted by
a judge one by one (every wire and the goal as a whole). It is not a complete label of the row: a goal the rules did
not write is not there. The next run takes a circuit found there as accepted with no judge. The verdicts themselves
(accepted and rejected, with the judge and the run) are in `../annotations/semantic-goal/judged/`.

| Where | Rows |
| --- | --- |
| `benchmark-1/0001.csv`, `real-pending-eval/<source>/*.csv` | Their own rows; the column is added at the end when a row first gets an accepted circuit. |
| `official-eval/<source>/NNNN.csv` | Columns `context,input,source,source_id,accepted_goals`: real turns of the 1,600 eval-only turns of the syntax official benchmark (`soplang-nlu/eval-results/2026-12-04-official-2/real/`; WildChat-1M, MT-Bench, IFEval, OpenAssistant oasst2, GSM8K; licences in `soplang-nlu/eval-results/2026-12-04-official-2/real/sources/`) that had no row here; a row is written when it first gets an accepted circuit. An MT-Bench second turn has its first turn as `context`. |

**Evaluation only:** nothing may be trained or tuned on these rows (the training scripts of soplang-nlu skip every input
of `benchmark-*/`, `real-pending-eval/` and `official-eval/`). `tools/semantic-goal/sessions.mjs` writes
`real-pending-eval/` anew without this column: keep it when that tool is run again.

## Real sessions, unlabelled

`real-pending/<source>/NNNN.csv` and `real-pending-eval/<source>/NNNN.csv` hold real user texts, not yet labelled,
with the columns `context,input,source_id` (at most 100 rows per file). They are built by
`node tools/semantic-goal/sessions.mjs` from the screened pool `syntactic/general/real-turns-pending/` (its training
split; its screening is kept). Each folder carries the source's attribution and licence.

| Source | How a session is recovered |
| --- | --- |
| OpenAssistant oasst2 (Apache-2.0) | The user messages of one conversation tree, with the parent of each message taken from the oasst2 message dump in `imported/_downloads/oasst2/`. A row's `context` is the earlier user turns of its thread, oldest first, joined by a blank line. A thread ends at its first user turn that is not in the pool. The assistant's replies are not included. |
| WildChat-1M (ODC-BY 1.0) | The pool holds only the first user turn of each conversation, so each session is one row with an empty `context`. |
| GSM8K (MIT) | One problem is one row with an empty `context`. |

| Folder | Rows (sessions) on 2026-12-04 |
| --- | --- |
| `real-pending/oasst2` | 1,534 (697); 837 rows have a context |
| `real-pending/wildchat` | 632 (632) |
| `real-pending/gsm8k` | 539 (539) |
| `real-pending-eval/oasst2` | 162 (83) |
| `real-pending-eval/wildchat` | 68 (68) |
| `real-pending-eval/gsm8k` | 61 (61) |

Every oasst2 session the pool gives is used; 600 GSM8K and 700 WildChat sessions are drawn by a salted SHA-256 rank.
3,329 oasst2 follow-up turns are left out because an earlier user turn of their thread is not in the pool. Five
texts that match the credential pattern of `tools/real-turns/select.py` are left out.

**Held-out evaluation share.** A session whose SHA-256 of its session id (the oasst2 tree id, the WildChat
conversation hash, the GSM8K row id), read as a 32-bit number, falls in the lowest 10% goes to `real-pending-eval/`.
Nothing may be tuned on these rows, and nobody tuning rules should read them.

