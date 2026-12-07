# smcalflow (held out)

| Field | Value |
| --- | --- |
| Source | SMCalFlow 1.0 (Microsoft Semantic Machines) |
| URL | https://github.com/microsoft/task_oriented_dialogue_as_dataflow_synthesis ; data file `datasets/SMCalFlow-1.0/smcalflow-v1.0.full.data.tgz` (`valid.dataflow_dialogues.jsonl`, `user_utterance.original_text`) |
| Licence | README: "The dataset is distributed under the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/legalcode) license." This folder and anything derived from it (its circuits) are under CC BY-SA 4.0. |
| Citation | Semantic Machines et al., 'Task-Oriented Dialogue as Dataflow Synthesis', TACL 8 (2020) 556-571 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 2,500 user turns of the validation dialogues, at most 2 per dialogue, sampled evenly across the
kinds of request read from the turn's program: create, find, update, delete, weather, people, places, time, other.
Turns marked `skip` were left out, and so were messages that do not stand alone, duplicates, messages already in the
dataset, and messages the spell checker would change (see `../README.md`). Training (`syntax/train/general/smcalflow/`)
takes only the train dialogues, so no dialogue sits on both sides.
