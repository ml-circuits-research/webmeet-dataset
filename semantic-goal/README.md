# Semantic-goal layer

The data of the semantic-goal layer of soplang-nlu. The layer reads a new text of a session together with what was said
before, and writes what was understood: one circuit for each thing the user stated or asked, without the grammar of
the language and with every reference decided. The form and its rules: soplang-nlu `docs/semantic-goal/README.md`;
the declaration: soplang-nlu `schemas/semantic-goal/schema.sop`.

## What is where

| Folder | What it holds |
| --- | --- |
| `train/<source>/` | **Training**: real sessions (`oasst2`, `wildchat`, `gsm8k`), rows judged and rows not judged yet |
| `train/sentences/<source>/` | **Training**: single sentences of `../syntax/train/general/` that hold a linking word whose role the rules cannot decide ("in", "for", "with", …); no context |
| `train/left-out.jsonl` | Rows the first Codex route did not store, with the reason (found by text) |
| `eval/<source>/` | **Held out, evaluation only**: one pool; the column `origin` says where each row came from |
| `examples/0001.csv` | 26 rows (41 circuits) written by hand on 2026-12-04 to fix the form by example; invented texts, used in prompts and unit tests |
| [`verdicts/`](verdicts/README.md) | The verdict cache: every goal circuit and reference decision a judge checked |
| `colab/` | A Colab notebook run by hand (1,000 held-out turns annotated by the local model); it goes to `../legacy/` once its results are imported |

**The rule:** a folder named `eval` never reaches training (`../README.md`, "Train and eval"). `node tools/layers.mjs
check` fails when an input of `eval/` is also an input of `train/`.

## The columns

| Column | Contents |
| --- | --- |
| `context` | What was said earlier in the session, plain text; messages separated by an empty line. A message starting with `system:` or `response:` has that role; every other one is a user request. Empty at the start of a session |
| `input` | The new text of the user |
| `goal1` … `goalN` | One circuit per cell. Its first wire, `@g1`, is the goal; then the wires of its things, then the goals it names in `given` and `depends`. Empty cells fill the row up to the widest row of the file |
| `source_id` | The upstream id (oasst2 message or tree id, WildChat conversation hash, GSM8K row id) |
| `converted` | How a row was changed on 2026-12-04 when linking words stopped being keys: `relation`, `rule-role`, `deepseek-role` (joined by `\|`); empty when nothing changed |
| `typed`, `typed_note` | JSON. `typed`: goals whose goal wire got one of the 20 wire types and was accepted by the local Qwen judge (2026-12-07); read a goal from `typed` when it is there. `typed_note`: the proposals the judge rejected, with its reason |

A session of several turns is several rows: the `context` of a row is the text of the earlier turns.

### Columns of the training rows

| Column | Contents |
| --- | --- |
| `written_by` | Who wrote the circuits: `codex-gpt-6.2-sol`, or `goal-rules-<commit>` (soplang-nlu `strategies/goal-rules` at that commit) |
| `accepted_by` | Who accepted every goal of the row: `codex-gpt-6.2-sol`, `qwen4-35b-a3b (local, wire by wire)`, `deepseek-v4-1-flash-1017 (appeal, wire by wire)`. **Empty: the row is not judged yet** and holds no goal |
| `rules` | The judge's rules: a soplang-nlu commit (Codex route; rows under `2bd2b84` follow rules older than settled cases 18-21 and are to be judged again) or `judge-rules <hash>` |
| `complete` | Rows made by judging: `1` when every goal the rules wrote was accepted (the goals are the whole reading), `0` when some were left out |
| `refs` | Rows made by judging: JSON list of accepted reference decisions `{piece, kind, word, n, refers, where, antecedent}` (`refers`: `same`, `outside`, `none`); an entry with `by: "fix"` is a correction of a rejected decision (the local Qwen chose it twice among numbered candidates, in two orders) |
| `fixed` | Rows made by judging: the goal columns (`goal2 goal3`) that hold a rewrite of a rejected or incomplete goal (rewritten by the LLM named in `written_by`, checked by the schema, form and completeness checks, accepted wire by wire by the local Qwen; roles inferred from the session are marked `inferred=<key>` on their wire) |

### Columns of the eval pool

| Column | Contents |
| --- | --- |
| `origin` | `benchmark-1`: 100 rows with goals written by Claude Opus and judged by Codex (2026-12-04); `real-pending-eval`: the held-out share of the real sessions; `official-eval`: a real turn of the official syntax benchmark that first got an accepted goal in an official semantic-goal run |
| `accepted_goals` | JSON list of goal circuits a judge accepted one by one in an official run (every wire and the goal as a whole); not a complete label: a goal the rules did not write is not there |
| `unresolved` | JSON. How the row's circuits were changed on 2026-12-07 when unresolved things got criteria (soplang-nlu `tools/convert-unresolved.mjs`): `{"<cell>": {"rules": [pronoun, reply, be, amount], "old": "<old circuit>", "by": "certain" or "qwen"}}`; `removed: true` when the Qwen judge rejected the converted form and the old circuit left `accepted_goals`; `kept` when a label column kept the old circuit. Empty when nothing changed |

## How rows get their goals

| Route | What it does | Where its rows go |
| --- | --- | --- |
| Codex route (2026-12-04) | Codex writes, Codex judges (`soplang-nlu tests/benchmark/semantic-goal/write-goals.mjs`, `judge.mjs`); `append-train.mjs` stores | `train/<source>/`, `train/sentences/<source>/` |
| Rules route with DeepSeek checklist (2026-12-04 evening) | 317 sentence rows written by the rules, checked by DeepSeek, accepted by Codex | `train/sentences/<source>/` |
| Mining (2026-12-07) | Real turns for the types with no label yet (`mine-types.mjs`), judged wire by wire | `train/oasst2/0009.csv` |
| Judging our own outputs (2026-12-07 on) | brainVSS + the rules read real training turns; the local Qwen judge checks each goal wire by wire (b0001–b0004: a rejected goal went once to DeepSeek). From batch b0005 on, rejections are corrected with the local Qwen: a rejected reference gets a choice confirmed in two orders, a rejected or incomplete goal a checked rewrite (`train-by-judging.mjs`, `fix-rejected.mjs`); b0001–b0004 kept only accepted goals | `train/<source>/` (`written_by` = `goal-rules-<commit>`, `+deepseek-fix` or `+qwen-fix` with rewritten goals, `+qwen-ref-fix` with corrected references) |
| Rare types written by the local Qwen (2026-12-08 on) | Training turns mined by cue phrases for the rare goal types, a Qwen yes/no pre-check, then Qwen writes every goal of the turn; schema, form and completeness checks (one rewrite with the findings), the Qwen judge wire by wire (soplang-nlu `write-rare.mjs`) | `train/<source>/` (`written_by` = `qwen-write`) |
| Official benchmark (every run) | A fresh 10% of the eval pool is read and judged; accepted goals are added to `accepted_goals` | `eval/<source>/` |

Storing a judged row whose text waits in `train/` (empty `accepted_by`) fills that row in place; other rows are added at
the end of their folder, at most 100 rows a file (soplang-nlu `tests/benchmark/semantic-goal/train-rows.mjs`).

## Sources and the held-out share

| Source | Sessions |
| --- | --- |
| OpenAssistant oasst2 (Apache-2.0) | The user messages of one conversation tree; a row's context is the earlier user turns of its thread, oldest first |
| WildChat-1M (ODC-BY 1.0) | First user turns only: one row, empty context |
| GSM8K (MIT) | One problem, one row, empty context |
| MT-Bench, IFEval (eval pool only) | Turns of the official syntax benchmark's real turns (`../syntax/eval/real-turns/`); an MT-Bench second turn has its first turn as context |

A session whose SHA-256 of its session id, read as a 32-bit number, falls in the lowest 10% is held out (`eval/`, origin
`real-pending-eval`); the rest is training (`train/`). The split was made by `tools/semantic-goal/sessions.mjs` on
2026-12-04 from the screened pool `../syntax/train/general/real-turns-pending/`. Each source folder carries the source's
`ATTRIBUTION.md` and `LICENSE`.

## State (2026-12-07)

| Item | State |
| --- | --- |
| `train/` | 5,638 rows; 1,174 not judged yet (oasst2, wildchat, gsm8k sessions) |
| `eval/` | 484 rows: 100 `benchmark-1`, 261 `real-pending-eval`, 123 `official-eval` |
| Verdicts | 4,614 judgments (`verdicts/`) |
| Rows judged under old rules | Codex rows with `rules` = `2bd2b84` wait to be judged again |
| `colab/` | Prepared, not run yet; its results are imported with `import-colab.mjs`, then the folder moves to `../legacy/` |
