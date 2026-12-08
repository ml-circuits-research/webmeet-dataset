# topv2: annotations of TOPv2 (Facebook / Meta)

The rows of `corpus-annotations/train/topv2/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | TOPv2 (Facebook / Meta) |
| URL | https://fb.me/TOPv2Dataset (https://dl.fbaipublicfiles.com/topv2/TOPv2_Dataset.zip) |
| Downloaded file | `topv2/TOPv2_Dataset.zip`, SHA-256 `e73a13eb32f67f69c630abde549fa153f288564e2703b71492f04cb59b2cae13` |
| Licence | CC BY-SA 4.0. LICENSE inside the zip ("Attribution-ShareAlike 4.0 International"; copied as LICENSE). Already accepted for this dataset (syntax/train/general/topv2). Share-alike. |
| Citation | Chen et al. 2020. Low-Resource Domain Adaptation for Compositional Task-Oriented Semantic Parsing. EMNLP 2020. |
| Converter | `tools/corpus-annotations/topv2.py`; mapping `corpus-annotations/mappings/topv2.json` |
| Split | <domain>_train and _eval -> train/; _test -> eval/ (only test rows whose text is no training text). |
| Rows (2026-12-08) | train 138,853, eval 1,990 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `semantic_parse` | [IN:<intent> words [SL:<slot> words ] ]; slots may hold nested intents |

## Known mismatches with our terms

- Only the root intent and its outermost slots are mapped; nested intents (a location described by [IN:GET_LOCATION ...]) stay in original.

Left out by the exclusions (counts of this build): train: held-out text (left out): 2,904, test split: text also a training text (left out): 36,719, test split: repeated text (left out): 76.
