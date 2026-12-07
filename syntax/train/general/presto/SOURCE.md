# presto

| Field | Value |
| --- | --- |
| Source | PRESTO (Google), English (en-US), Goel et al., arXiv:2303.08954 (2023) |
| URL | https://github.com/google-research-datasets/presto ; https://storage.googleapis.com/gresearch/presto/presto_v1.zip |
| Licence | CC BY 4.0. README: "PRESTO is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)." |
| Imported | 2026-11-29 |

47,729 messages: the last user turn of the en-US examples of the train and dev splits. Code-mixed examples were left out. The test split is not used here: 3,000 of its messages are the held-out `syntax/eval/nlu/presto/`.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
