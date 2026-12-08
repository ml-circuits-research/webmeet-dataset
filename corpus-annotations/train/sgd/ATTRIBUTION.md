# sgd: annotations of Schema-Guided Dialogue (SGD), Google Research

The rows of `corpus-annotations/train/sgd/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | Schema-Guided Dialogue (SGD), Google Research |
| URL | https://github.com/google-research-datasets/dstc8-schema-guided-dialogue |
| Downloaded file | the data files named in the converter (no single archive; downloaded 2026-11-28/29) |
| Licence | CC BY-SA 4.0. LICENSE.txt of the repository (copied as LICENSE). Already accepted for this dataset (syntax/train/general/sgd). Share-alike: this folder is under CC BY-SA 4.0. |
| Citation | Rastogi et al. 2020. Towards Scalable Multi-Domain Conversational Agents: The Schema-Guided Dialogue Dataset. AAAI 2020. |
| Converter | `tools/corpus-annotations/sgd.py`; mapping `corpus-annotations/mappings/sgd.json` |
| Split | train and dev -> train/; test -> eval/ (only test turns whose text is no training text). |
| Rows (2026-12-08) | train 176,075, eval 840 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `frames` | per service: actions {act, slot, values} (INFORM_INTENT, INFORM, REQUEST, SELECT, AFFIRM, NEGATE, REQUEST_ALTS, THANK_YOU, GOODBYE, AFFIRM_INTENT, NEGATE_INTENT), slot spans {slot, start, exclusive_end} (offsets in the original utterance), state {active_intent, requested_slots} (the cumulative slot_values are left out for size) |
| `system_actions_before` | the actions of the system turn just before |

## Known mismatches with our terms

- The dialogues are generated from a simulator and paraphrased by crowd workers: the acts are exact, the wording is sometimes stiff.
- An unprompted INFORM gets no goal type.

Left out by the exclusions (counts of this build): held-out texts said in many dialogues (rows only left out): 198, train: held-out text (left out): 9,777, train: dialogue with a held-out turn (left out): 3,493, test split: text also a training text (left out): 41,439, test split: repeated text (left out): 18.
