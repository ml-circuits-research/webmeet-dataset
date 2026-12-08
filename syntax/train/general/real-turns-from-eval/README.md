# Real-turn pieces moved from the evaluation pool (training)

Training rows of the syntax layer: the pieces of 643 real user turns that were evaluation-only until 2026-12-08 (the
official syntax benchmark's `../../../eval/real-turns/sample.jsonl`). Owner decision of 2026-12-08: the semantic-goal
benchmark got a fresh pool of never-seen texts (`../../../../semantic-goal/eval/fresh/`), the old semantic-goal eval rows
with a validated goal became training rows, and their texts left the syntax benchmark pool for this folder. Made by
soplang-nlu `tools/eval-to-train.mjs`.

| What | Where |
| --- | --- |
| Rows | `<source>/NNNN.csv`: `text`, `sop`, `sop2`, `sop3`, `source`, `accepted_by` |
| Provenance | `sources.jsonl`: `{row, source, source_id, turn, piece}` (`turn` = the id the turn had in `sample.jsonl`, `piece` = its piece number) |
| Licences | `<source>/ATTRIBUTION.md` and `LICENSE` (the real turns' licences) |

Each turn was cut as the official benchmark v4 cuts it (`readerInput` segments, literal blocks left out). A piece is a
row when the verdict store (`../../../verdicts/`) holds an accepted reading of it: `sop` is the newest accepted reading,
`sop2` and `sop3` further accepted readings with another core; `accepted_by` = `judge`; `source` = the reader that wrote
`sop` (`unrecorded` when the store does not say).

| Source | Rows |
| --- | ---: |
| gsm8k | 317 |
| ifeval | 265 |
| ifeval-transfer | 471 |
| mtbench | 229 |
| oasst2 | 136 |
| wildchat | 685 |
| All | 2,103 |

Left out: 419 repeated pieces, 102 pieces that were already training texts, 145 pieces never judged, 19 with no
accepted reading. 1,363 rows have a second accepted reading.

**Released for training (owner, 2026-12-08).** Copies of these texts remain in soplang-nlu's official run folders
(`official-3`, `official-4-*`, the semantic-goal official runs), which the training builders hold out; the text living
here wins: soplang-nlu `lib/dataset-paths.mjs` `releasedTexts` is skipped by those exclusions. 1,987 of the 2,103 rows
are usable; the other 116 equal a text or piece still held out (a short piece also said in a remaining eval turn). The
frozen official v3 benchmark holds 2,518 of its 5,250 real pieces with these texts: its real-piece scores are no longer
held-out scores for models trained after 2026-12-08.
