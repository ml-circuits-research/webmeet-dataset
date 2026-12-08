# clinc150: annotations of CLINC150 (oos-eval)

The rows of `corpus-annotations/train/clinc150/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | CLINC150 (oos-eval) |
| URL | https://github.com/clinc/oos-eval |
| Downloaded file | `clinc150/data_full.json`, SHA-256 `36923c3705a59e08fe9c3883d8bc2dd966ef93e22cb78ac41171782a698d56e0` |
| Licence | CC BY 3.0 Unported (https://creativecommons.org/licenses/by/3.0/legalcode). README of the repository: Creative Commons Attribution 3.0 Unported. |
| Citation | Larson et al. 2019. An Evaluation Dataset for Intent Classification and Out-of-Scope Prediction. EMNLP 2019. |
| Converter | `tools/corpus-annotations/intents.py`; mapping `corpus-annotations/mappings/clinc150.json` |
| Split | data_full train, val, oos_train, oos_val and the extra rows of data_oos_plus -> train/; test and oos_test -> eval/. |
| Rows (2026-12-08) | train 18,309, eval 392 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `intent` | one of 150 intents or oos (out of scope) |

## Known mismatches with our terms

- An intent fixes the domain, not the form: a few rows typed query are said as a request ("I need my balance") and the other way round.

Left out by the exclusions (counts of this build): train: held-out text (left out): 41, test split: text also a training text (left out): 5,108.
