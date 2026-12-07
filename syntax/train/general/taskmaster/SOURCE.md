# taskmaster

| Field | Value |
| --- | --- |
| Source | Taskmaster-1, -2, -3 and -4 (Google), Byrne et al., EMNLP 2019, and the later releases |
| URL | https://github.com/google-research-datasets/Taskmaster (`TM-1-2019/self-dialogs.json`, `TM-1-2019/woz-dialogs.json`, `TM-2-2020/data/*.json`, `TM-3-2020/data/*.json`, `TM-4-2024/data/*.json`) |
| Licence | CC BY 4.0. Each folder's README: "... from Google LLC, made available under the Creative Commons Attribution 4.0 License." |
| Imported | 2026-11-29 |

307,010 messages: the user turns of every dialogue of the four releases (pizza, auto repair, rides, movies, coffee, restaurants; flights, food, hotels, music, sports; movie tickets; coffee). Many are turns inside a dialogue ("7 or 7:40", "What about the setting?"). Every dialogue that has a turn in the held-out `syntax/eval/nlu/taskmaster-1/` is left out whole.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
