# nlupp: annotations of NLU++ (PolyAI)

The rows of `corpus-annotations/train/nlupp/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | NLU++ (PolyAI) |
| URL | https://github.com/PolyAI-LDN/task-specific-datasets (nlupp/data) |
| Downloaded file | the data files named in the converter (no single archive; downloaded 2026-11-28/29) |
| Licence | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/legalcode). README of the repository: "licensed under the license found in the LICENSE file"; LICENSE starts "Attribution 4.0 International". |
| Citation | Casanueva et al. 2022. NLU++: A Multi-Label, Slot-Rich, Generalisable Dataset for Natural Language Understanding in Task-Oriented Dialogue. Findings of NAACL 2022. |
| Converter | `tools/corpus-annotations/intents.py`; mapping `corpus-annotations/mappings/nlupp.json` |
| Split | 20 cross-validation folds, no test split: all -> train/. |
| Rows (2026-12-08) | train 3,052, eval 0 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `intents` | multi-label intent modules (actions, question words, topics) |
| `slots` | {name: {text, span, value}} |

## Known mismatches with our terms

- Rows with only topic modules get no goal type.

Left out by the exclusions (counts of this build): train: held-out text (left out): 28.
