# Provisional labels (picks)

Owner decision 2026-11-30: every message of the bulk labelling of `syntax/train/general/` gets a label as soon as both
readers (spaCy and rVSS a19b) and the ModernBERT verifier score exist for it, so the dataset is fully labelled even if
Codex stops. Codex then only cleans the doubtful ones, lowest score first.

| Item | What |
| --- | --- |
| Who gets a pick | a read and scored message that rule b (`verified/`) does not label and that has no Codex verdict |
| Pick rule | the readers write the same core: that circuit; they differ: the circuit with the higher ModernBERT score (spaCy's on a tie or a missing score); only one valid circuit: that one |
| In the CSV | `accepted_by` = `pick`, `source` = `spacy+rvss`, `spacy` or `rvss` |
| Provenance | `2026-11-30-bulk-general-pick-NN.jsonl` (text, sop, pick (agree, spacy, rvss), rule, both circuits, both scores): **local only** since 2026-11-30 (git-ignored, owner: only long-term valuable files go to GitHub). Regenerate: in soplang-nlu, `node --max-old-space-size=24000 tests/benchmark/syntax/bulk/pick.mjs apply` writes a provenance line for every message it picks from the readers' outputs and verifier scores (`.local-data/bulk-general/chunks/messages-XX.jsonl`); for picks already written, the same rule (`pickOf` in pick.mjs) gives the same circuit from those files |
| Later | a Codex verdict replaces the pick (a pick has the lowest acceptance; `addVariant` in soplang-nlu `tests/benchmark/syntax/lib.mjs`) |
| Quality (300 random picks judged by Codex, 2026-11-30) | readers agree below the rule-b threshold: 139/150 = 92.7% (87.7%-96.0%); readers differ: 125/149 = 83.9% (77.4%-89.1%; spaCy picked 89/100, rVSS picked 36/49); weighted by the two populations 88.5% |

Training should weight picks below judged (`judge`, `written`, `codex`) and rule-b (`agreement`) labels; they are the
first to clean. Code: soplang-nlu `tests/benchmark/syntax/bulk/pick.mjs`; records:
`eval-results/2026-11-29-bulk-general/pick-check/`.
