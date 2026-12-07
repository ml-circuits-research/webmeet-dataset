# smcalflow

| Field | Value |
| --- | --- |
| Source | SMCalFlow 1.0 (Microsoft Semantic Machines), 'Task-Oriented Dialogue as Dataflow Synthesis', TACL 2020 |
| URL | https://github.com/microsoft/task_oriented_dialogue_as_dataflow_synthesis (`datasets/SMCalFlow-1.0/smcalflow-v1.0.full.data.tgz`) |
| Licence | CC BY-SA 4.0. README: "The dataset is distributed under the CC BY-SA 4.0 license." This folder and anything derived from it (its circuits) are under CC BY-SA 4.0. |
| Imported | 2026-11-29 |

81,555 messages: the user turns of the train dialogues (turns marked `skip` left out). The validation dialogues are not used here: 2,500 of their turns are the held-out `syntax/eval/nlu/smcalflow/`, so no dialogue sits on both sides.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
