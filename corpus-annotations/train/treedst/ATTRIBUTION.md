# treedst: annotations of TreeDST (Apple)

The rows of `corpus-annotations/train/treedst/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | TreeDST (Apple) |
| URL | https://github.com/apple/ml-tree-dst (dataset/treedst.zip) |
| Downloaded file | `treedst/treedst.zip`, SHA-256 `fef0d919ed870e402e0daa2dcfcf2519de560e090677c123a77150f197ba388d` |
| Licence | CC BY-SA 3.0 Unported (https://creativecommons.org/licenses/by-sa/3.0/legalcode). README of the repository: "The TreeDST dataset is licensed under the Creative Commons Attribution-ShareAlike 3.0 Unported License." (the code is Apache 2.0). Already accepted for this dataset (syntax/train/general/treedst). Share-alike: this folder is under CC BY-SA 3.0. |
| Citation | Cheng et al. 2020. Conversational Semantic Parsing for Dialog State Tracking. EMNLP 2020. |
| Converter | `tools/corpus-annotations/treedst.py`; mapping `corpus-annotations/mappings/treedst.json` |
| Split | train and dev -> train/; test -> eval/ (only test turns whose text is no training text: most test turns were already imported as syntax training messages, so eval/ is small). |
| Rows (2026-12-08) | train 139,473, eval 367 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `added` | the paths the turn adds to the user dialogue state (domain/method/object/equals/slot/.../value); `reference/<type>` marks a thing referred to |
| `removed` | paths the turn removes |
| `system_acts` | the system acts before the turn (prompt, inform, offer paths); the corpus has no system text |

## Known mismatches with our terms

- The context holds the earlier user turns only (no system text in the source).
- Date leaves ("7" for "the 7th") often do not match the words of the turn: such values get no span.
- The input state is sometimes inconsistent (a synthetic corpus): a turn whose state change is only a removal is typed as a correction.
- A reference has no word in the source; as for SMCalFlow the word is filled only when the turn has one anaphoric word.

Left out by the exclusions (counts of this build): held-out texts said in many dialogues (rows only left out): 29, train: held-out text (left out): 4,939, train: dialogue with a held-out turn (left out): 198, test split: text also a training text (left out): 22,522, test split: repeated text (left out): 8.
