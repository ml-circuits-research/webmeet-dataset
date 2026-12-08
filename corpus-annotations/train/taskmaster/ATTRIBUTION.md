# taskmaster: annotations of Taskmaster-1, -2, -3, -4 (Google Research)

The rows of `corpus-annotations/train/taskmaster/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | Taskmaster-1, -2, -3, -4 (Google Research) |
| URL | https://github.com/google-research-datasets/Taskmaster |
| Downloaded file | the data files named in the converter (no single archive; downloaded 2026-11-28/29) |
| Licence | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/legalcode). each release's README: "... from Google LLC, made available under the Creative Commons Attribution 4.0 License." |
| Citation | Byrne et al. 2019. Taskmaster-1: Toward a Realistic and Diverse Dialog Dataset. EMNLP 2019 (and the README of each later release). |
| Converter | `tools/corpus-annotations/taskmaster.py`; mapping `corpus-annotations/mappings/taskmaster.json` |
| Split | everything -> train/ (TM-1's split lists were not downloaded; TM-2 to TM-4 have none). The dialogues of the held-out syntax/eval/nlu/taskmaster-1/ turns are left out whole. |
| Rows (2026-12-08) | train 261,968, eval 0 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `segments` | labelled spans of the user turn: {text, start, end, labels}; a label is <vertical>.<argument> (TM-1 with .accept or .reject: the transaction status of the value) |
| `annotations` | TM-4: API calls and responses of the turn |

## Known mismatches with our terms

- No dialogue acts: goal_types is always empty.
- Only user turns with a labelled span or an API annotation are rows (262,049 of 549,990).
- .accept/.reject is a transaction status, not the user agreeing.

Left out by the exclusions (counts of this build): held-out texts said in many dialogues (rows only left out): 160, train: dialogue with a held-out turn (left out): 2,774, train: held-out text (left out): 3,260.
