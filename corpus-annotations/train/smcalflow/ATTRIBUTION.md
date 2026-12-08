# smcalflow: annotations of SMCalFlow 1.0 (Microsoft Semantic Machines)

The rows of `corpus-annotations/train/smcalflow/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | SMCalFlow 1.0 (Microsoft Semantic Machines) |
| URL | https://github.com/microsoft/task_oriented_dialogue_as_dataflow_synthesis (datasets/SMCalFlow-1.0/smcalflow-v1.0.full.data.tgz) |
| Downloaded file | `smcalflow/smcalflow-v1.0.full.data.tgz`, SHA-256 `7c87c5c9694343cda5a68fc90696b77fd659c053e5a7b3be81bcbf7f02be48ab` |
| Licence | CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/legalcode). README of the repository: "The dataset is distributed under the CC BY-SA 4.0 license." Already accepted for this dataset (syntax/train/general/smcalflow). Share-alike: this folder is under CC BY-SA 4.0. |
| Citation | Semantic Machines, Andreas et al. 2020. Task-Oriented Dialogue as Dataflow Synthesis. TACL 8:556-571. |
| Converter | `tools/corpus-annotations/smcalflow.py`; mapping `corpus-annotations/mappings/smcalflow.json` |
| Split | train dialogues -> train/; validation dialogues -> eval/ (the test split is not public; the validation split is the public evaluation split). 2,500 validation turns are also the held-out syntax/eval/nlu/smcalflow/. |
| Rows (2026-12-08) | train 109,842, eval 9,487 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `lispress` | the program of the turn (an s-expression over calendar, people, place and weather functions); `refer` asks the dialogue history for the most salient earlier thing of a type; `ReviseConstraint` changes a constraint of the previous request; `ConfirmAndReturnAction` / `ChooseCreateEvent*` accept the agent's proposal; `Fence*` mark out-of-scope requests; `Pleasantry*` small talk |
| `program_execution_oracle` | has_exception, refer_are_correct: the source's checks of the program |

## Known mismatches with our terms

- A query inside a task (finding the event an update changes) is no goal: when a turn has a task, query is dropped (mapping `precedence`).
- Roles come only from literal values (strings, names, numbers, days) and from a few time calls (Today, Tomorrow, Morning, ...); relative times built by functions ("the Friday after that") get no span.
- `refer` has no word and no antecedent turn in the source: the word is filled only when the turn holds exactly one anaphoric word (`word_by`); the antecedent is the agent's last message that described an entity (`antecedent_by` says so): a guess by salience, not a label.
- `name` entries (refer of RecipientWithNameLike, "Jeff") are name look-ups, not anaphors.

Left out by the exclusions (counts of this build): held-out texts said in many dialogues (rows only left out): 284, train: held-out text (left out): 10,071, train: dialogue with a held-out turn (left out): 1,287, test split: text also a training text (left out): 3,979, test split: repeated text (left out): 33.
