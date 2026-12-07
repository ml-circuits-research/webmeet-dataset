# presto (held out)

| Field | Value |
| --- | --- |
| Source | PRESTO (Google), English (en-US) |
| URL | https://github.com/google-research-datasets/presto ; data file https://storage.googleapis.com/gresearch/presto/presto_v1.zip (`presto_test.jsonl`, field `inputs`, the last user turn) |
| Licence | README: "PRESTO is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)." |
| Citation | Goel et al., 'PRESTO: A Multilingual Dataset for Parsing Realistic Task-Oriented Dialogs', arXiv:2303.08954 (2023) |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 3,000 last user turns of en-US examples of the test split, sampled evenly across the 34 intents of
the targets:

| Messages | Kind (`linguistic_phenomena` of the source) |
| ---: | --- |
| 300 | within-turn corrections ("Send that video, I mean audio message to Gertrude.") |
| 300 | disfluencies ("Email my my dad with directions to the to the wedding.") |
| 2,400 | the others, mostly with no phenomenon |

Code-mixed examples were left out. So were messages that do not stand alone, duplicates, messages already in the
dataset, and messages the spell checker would change (see `../README.md`). Training (`syntax/train/general/presto/`)
takes only the train and dev splits, so no PRESTO example sits on both sides.
