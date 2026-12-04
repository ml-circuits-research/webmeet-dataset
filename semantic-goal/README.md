# Semantic-goal labels · draft 0

This folder starts the dataset of the semantic-goal layer of `soplang-nlu`. The layer reads a new text of a session
together with what the user wrote before, and writes one circuit for each thing the user stated or asked. The schema
and its rules are in `soplang-nlu/docs/semantic-goal/README.md`; the declaration is
`soplang-nlu/schemas/semantic-goal/schema.sop`. The schema is a draft and can still change.

## The columns

| Column | Contents |
| --- | --- |
| `context` | What the user wrote earlier in the session, as plain text. Empty at the start of a session. |
| `input` | The new text, as plain text. |
| `goal1` … `goalN` | One circuit per cell: a goal wire (`semantic-goal.info`, `constraint`, `material`, `query` or `task`), the syntax wires of its clause, the anaphora wires, and the copied wires of what it depends on. Empty cells fill the row up to the widest row of the file. |

A session of several turns is several rows: the `context` of a row is the text of the earlier turns.

## What is here

| File | Contents |
| --- | --- |
| `seed/0001.csv` | 14 rows written by hand on 2026-12-04 to fix the schema by example: a pronoun bound across turns, a word problem (facts and a derived question), a task with constraints, a standing constraint, supplied material, an unresolved reference, mixed kinds in one sentence, a fragment that continues an earlier question, a definite phrase. The texts were invented for the draft. They are placeholders until real sessions replace them. No judge has read these rows. |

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

The syntax wires in the cells follow the `syntax` schema (`../syntactic/README.md`).
