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

The syntax wires in the cells follow the `syntax` schema (`../syntactic/README.md`).
