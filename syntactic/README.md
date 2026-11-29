# Syntactic labels

This folder holds the same messages as `../semantic/`, each with its circuit in the `syntax` schema of `soplang-nlu` (clauses, nominals, relations and coordinations; the schema and its rules are in `soplang-nlu/docs/syntax-schema.md`).

A file here has the name and the place of its source file: `syntactic/drawing/style-01.csv` holds the messages of `semantic/drawing/style-01.csv`, in the same order, each message once. The two folders are mirrors: same paths, same messages, same order. `node tools/layers.mjs check` checks it, with no language model. A file holds at most 100 messages (since 2026-11-28; 1,000 before); a larger source is split into parts `<name>.01.csv`, `<name>.02.csv`, … in both folders (`node tools/layers.mjs split --max 100`).

| Column | Contents |
| --- | --- |
| `text` | The message, exactly as typed. |
| `sop` | Its circuit in the `syntax` schema, one wire per line. Empty when no circuit has been settled yet. |
| `source` | Who wrote the circuit: the names of the formalizers that wrote it, joined by `+`, or `judge` when a judge wrote it. |
| `accepted_by` | How the circuit was accepted: `agreement` (formalizers that read the message from different sources wrote the same circuit, up to where a phrase with a linking word attaches; no judge read it), `judge` (a judge read and accepted it), `written` (a judge wrote it because no formalizer's circuit was acceptable), `plausible` (one formalizer wrote it and nobody checked it yet), `codex` (Codex wrote it; only valid circuits kept, no judge pass), `pick` (a provisional label of the bulk labelling of `general/`: the circuit spaCy and rVSS agree on, else the one with the higher verifier score; no judge read it, about 88% acceptable, replaced when a judge's verdict arrives; see `../annotations/syntax/v1/provisional/README.md`), or empty when the message has no circuit yet. |
| `sop2`, `source2`, `accepted_by2` | Optional: a second acceptable circuit of the message, with its source and how it was accepted (same values as above). |
| `sop3`, `source3`, `accepted_by3` | Optional: a third acceptable circuit. |

## Several acceptable circuits: variants

A message may have more than one acceptable syntactic circuit (owner's decision of 2026-11-29). A row holds up to three, its *variants*: the primary label in `sop`, and up to two further variants in `sop2` and `sop3`. The full header is

```text
text,sop,source,accepted_by,sop2,source2,accepted_by2,sop3,source3,accepted_by3
```

and a file has the six optional columns only when one of its rows holds a further variant; every other file keeps `text,sop,source,accepted_by`. A row never has `sop2` without `sop`, and no two variants of a row are the same circuit (the same core). A reader is right on a message when it writes any of its variants (level L9 of the benchmark), so later layers can learn to choose among options of which at least one is right.

A circuit becomes a further variant when a judge accepts it and it differs from the variants the row has: the label stays when a judge accepted or wrote it, and the new circuit is appended while the row has fewer than three variants (otherwise it is kept in `../annotations/syntax/v1/judged/` only). A label settled by agreement, or a plausible one, is replaced by a circuit a judge accepted; one settled by agreement stays as a further variant unless it is rejected. The rules and the tools are in `soplang-nlu/tests/benchmark/syntax/README.md` ("The labels"). `tools/spelling/apply.mjs` corrects the words of every variant of a row, and empties all of them when a correction moves word boundaries.

Every file of `semantic/` has its file here. A file is filled in steps, and a message whose circuit is not settled yet has an empty `sop` cell:

1. Formalizers that read a message from different sources write a circuit for every message. A circuit that they wrote alike is settled by agreement and written here without a judge having read it; a judge reads a random share of these circuits as a control (on 2026-11-27: 1,154 read, 10 rejected).
2. For the other messages a judge reads one circuit, and the circuit is written here when the judge accepts it.
3. Where the judge rejects it, a judge writes the circuit.

A later step of the conversion fills empty cells and does not change a circuit that is already here. `accepted_by` says which step settled each circuit.

## The only store of labels

The circuit in the `sop` cell is the label of its message; `sop2` and `sop3`, when present, are further acceptable circuits of it. These files are the only place where the labels are kept: no other file repeats them. A circuit settled by agreement is recorded here alone, by `accepted_by`.

The tools of `soplang-nlu/tests/benchmark/syntax/` read the labels from these files and write them here:

- A conversion round (`round.mjs write`) fills the empty cells of its files.
- A benchmark run draws a sample of messages across many files. When its verdicts are published (`judge-publish.mjs`, and for packet folders `publish-corrections.mjs` and `vibe/publish-opus.mjs`), every circuit a judge accepted in the run is added to the variants of its message (see "Several acceptable circuits: variants"): a message with no label gets it as its label; a label settled by agreement is replaced, since a judge's word counts before agreement, and stays as a further variant; a label a judge accepted stays and the circuit is appended as a further variant. Until 2026-11-29 every accepted circuit replaced the label. Only the files that change are written, and in them only the rows of these messages; the order of the rows, the line ends and the message cells stay as they are, so the mirror with `semantic/` holds.

The core of a circuit, by which two circuits of one message are compared, is not stored. The tools compute it from the circuit when they look a message up.

The folder `../annotations/syntax/v1/judged/` keeps what the judges decided: every circuit a judge read, accepted or rejected, with the reason, and every circuit a judge wrote. A row whose `accepted_by` is `judge` or `written` has its line there.
