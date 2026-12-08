# multiwoz: annotations of MultiWOZ 2.1

The rows of `corpus-annotations/train/multiwoz/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | MultiWOZ 2.1 |
| URL | https://github.com/budzianowski/multiwoz (data/MultiWOZ_2.1.zip) |
| Downloaded file | `multiwoz/MultiWOZ_2.1.zip`, SHA-256 `8db3f6afe591383b8523b271f07727693e73012ecce47f3ac7987191e09b7523` |
| Licence | MIT. LICENSE of the repository: "The MIT License (MIT)", "Copyright (c) 2019 Paweł Budzianowski" (copied as LICENSE). |
| Citation | Budzianowski et al. 2018. MultiWOZ - A Large-Scale Multi-Domain Wizard-of-Oz Dataset for Task-Oriented Dialogue Modelling. EMNLP 2018. Eric et al. 2020. MultiWOZ 2.1: A Consolidated Multi-Domain Dialogue Dataset with State Corrections and State Tracking Baselines. LREC 2020. |
| Converter | `tools/corpus-annotations/multiwoz.py`; mapping `corpus-annotations/mappings/multiwoz.json` |
| Split | testListFile.txt -> eval/; train and valListFile -> train/. |
| Rows (2026-12-08) | train 63,066, eval 267 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `dialog_act` | {"<Domain>-<Act>": [[slot, value], ...]}; user acts Inform, Request, thank, bye, greet. In 2.1 the USER acts were written by the ConvLab heuristics, not by people (the README says so); the system acts are human |
| `span_info` | [act, slot, value, first word, last word] |
| `system_acts_before` | the acts of the system turn just before |

## Known mismatches with our terms

- User acts are heuristic, not human: lower trust than the other sources.
- An unprompted Inform (the criteria of a search) gets no goal type.
- MultiWOZ 2.3 adds coreference, but its repository states no licence: not used.

Left out by the exclusions (counts of this build): held-out texts said in many dialogues (rows only left out): 36, train: held-out text (left out): 760, test split: text also a training text (left out): 7,104, train: dialogue with a held-out turn (left out): 326, test split: repeated text (left out): 1.
