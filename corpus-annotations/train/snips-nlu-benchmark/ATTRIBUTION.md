# snips-nlu-benchmark: annotations of SNIPS NLU benchmark 2017 (sonos/nlu-benchmark)

The rows of `corpus-annotations/train/snips-nlu-benchmark/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | SNIPS NLU benchmark 2017 (sonos/nlu-benchmark) |
| URL | https://github.com/sonos/nlu-benchmark (2017-06-custom-intent-engines) |
| Downloaded file | the data files named in the converter (no single archive; downloaded 2026-11-28/29) |
| Licence | CC0 1.0. LICENSE of the repository (copied as LICENSE). |
| Citation | Coucke et al. 2018. Snips Voice Platform: an embedded Spoken Language Understanding system for private-by-design voice interfaces. arXiv:1805.10190. |
| Converter | `tools/corpus-annotations/intents.py`; mapping `corpus-annotations/mappings/snips.json` |
| Split | train_<intent>_full -> train/; validate_<intent> (the benchmark's test queries) -> eval/. |
| Rows (2026-12-08) | train 13,644, eval 53 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `intent` | one of 7 intents |
| `entities` | the labelled parts of the query |

## Known mismatches with our terms

- object_select ("this", "the current") is a pointing word: written as a reference with no antecedent.

Left out by the exclusions (counts of this build): test split: text also a training text (left out): 638.
