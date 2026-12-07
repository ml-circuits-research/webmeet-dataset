# multiwoz

| Field | Value |
| --- | --- |
| Source | MultiWOZ 2.1, Budzianowski et al., EMNLP 2018; Eric et al., LREC 2020 (2.1) |
| URL | https://github.com/budzianowski/multiwoz (`data/MultiWOZ_2.1.zip`, `data.json`, the even turns of each `log`) |
| Licence | MIT. `LICENSE`: "The MIT License (MIT)", "Copyright (c) 2019 Paweł Budzianowski". |
| Imported | 2026-11-29 |

56,960 messages: the user turns of all 10,438 dialogues (train, validation and test lists). Restaurant, hotel, attraction, taxi, train, hospital and police domains.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
