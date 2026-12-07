# taskmaster-1 (held out)

| Field | Value |
| --- | --- |
| Source | Taskmaster-1 (Google), self-dialogs |
| URL | https://github.com/google-research-datasets/Taskmaster (`TM-1-2019/self-dialogs.json`) |
| Licence | CC BY 4.0. `TM-1-2019/README.md`: "This is the work of Bill Byrne, and Saravanan Ganesh from Google LLC, made available under the Creative Commons Attribution 4.0 License." |
| Citation | Byrne et al., 'Taskmaster-1: Toward a Realistic and Diverse Dialog Dataset', EMNLP 2019 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 500 user turns of at least 5 words, at most one per dialogue, sampled evenly across the six tasks
(pizza ordering, auto repair, ride booking, movie tickets, coffee ordering, restaurant reservation). Left out:
- messages that do not stand alone;
- duplicates and messages already in the dataset;
- messages the spell checker would change (see `../README.md`).

Training (`syntax/train/general/taskmaster/`) leaves out every dialogue that has a turn here.
