# presto: annotations of PRESTO (Google Research), en-US

The rows of `corpus-annotations/train/presto/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | PRESTO (Google Research), en-US |
| URL | https://github.com/google-research-datasets/presto (https://storage.googleapis.com/gresearch/presto/presto_v1.zip) |
| Downloaded file | `presto/presto_v1.zip`, SHA-256 `1fc671692cceb31fbda17e351e47f2cc52ee8779042f92dc26674cc0cca2167f` |
| Licence | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/legalcode). README: "PRESTO is licensed under CC BY 4.0." |
| Citation | Goel et al. 2023. PRESTO: A Multilingual Dataset for Parsing Realistic Task-Oriented Dialogs. EMNLP 2023. |
| Converter | `tools/corpus-annotations/presto.py`; mapping `corpus-annotations/mappings/presto.json` |
| Split | train and dev -> train/; test -> eval/ (3,000 test turns are also the held-out syntax/eval/nlu/presto/). Code-mixed examples left out. |
| Rows (2026-12-08) | train 57,160, eval 27,481 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `targets` | <Function> ( <argument> « value » <argument> Constructor ( ... ) ); InferFromContext = a value the turn leaves to the context; ActivatedGivenness = a thing treated as already given |
| `linguistic_phenomena` | within-turn-correction, correct-argument, correct-action, cancel-action, disfluency, or empty |
| `context` | synthetic or human (how the previous turns were made) |

## Known mismatches with our terms

- The previous turns of many rows are synthetic (`context: synthetic`).
- correction is added for every marked correction, also a self-repair inside the turn.

Left out by the exclusions (counts of this build): train: held-out text (left out): 1,107, test split: text also a training text (left out): 3,715, test split: repeated text (left out): 290.
