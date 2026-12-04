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
| `seed/0001.csv` | 26 rows (41 circuits) written by hand on 2026-12-04 to fix the form by example: a reference decided across turns, a word problem, a task with constraints, a standing constraint, an attachment before and after its instruction, an undecided reference, a reminder with an inner task, a fragment completed from the earlier question, new and known things, a dependence between requests, a passive, a possessive, a system and a response message, a condition, an expressive, joined names, a yes-or-no question, a necessity. The texts are invented placeholders; labelled real sessions will replace them. |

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

