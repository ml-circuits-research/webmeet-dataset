# fb-multilingual-2019: annotations of Multilingual Task Oriented Dialog data (Schuster et al. 2019), English part

The rows of `corpus-annotations/train/fb-multilingual-2019/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | Multilingual Task Oriented Dialog data (Schuster et al. 2019), English part |
| URL | https://fb.me/multilingual_task_oriented_data (https://download.pytorch.org/data/multilingual_task_oriented_dialog_slotfilling.zip, en/*-en.tsv) |
| Downloaded file | `fb-multilingual/multilingual_task_oriented_dialog_slotfilling.zip`, SHA-256 `fdd3ab27570f0d9c3a692260c69c53c5bc5dfff145dadfc428d72b93566b5fce` |
| Licence | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/legalcode). README.md inside the zip: "Provided under the CC-BY-SA license." (no version named). Already accepted for this dataset (syntax/train/general/fb-multilingual-2019). Share-alike. |
| Citation | Schuster et al. 2019. Cross-lingual Transfer Learning for Multilingual Task Oriented Dialog. NAACL 2019. |
| Converter | `tools/corpus-annotations/topv2.py`; mapping `corpus-annotations/mappings/fb-multilingual-2019.json` |
| Split | train and eval -> train/; test -> eval/. |
| Rows (2026-12-08) | train 33,343, eval 377 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `intent` | <domain>/<intent> |
| `slots` | {start, end, label, text}; reminder/reference marks a word pointing at a reminder |

## Known mismatches with our terms

- Most rows repeat TOPv2 rows (the same family): their text is kept once per source folder, so a text may stand in both folders.

Left out by the exclusions (counts of this build): train: held-out text (left out): 1,359, test split: text also a training text (left out): 8,238, test split: repeated text (left out): 6.
