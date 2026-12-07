# fb-multilingual-2019

| Field | Value |
| --- | --- |
| Source | Multilingual task-oriented dialog data (Facebook), English part, Schuster et al., 'Cross-lingual Transfer Learning for Multilingual Task Oriented Dialog', NAACL 2019 |
| URL | https://fb.me/multilingual_task_oriented_data (redirects to https://download.pytorch.org/data/multilingual_task_oriented_dialog_slotfilling.zip; `en/*-en.tsv`, column 3) |
| Licence | CC BY-SA, confirmed in the `README.md` inside the zip: "## License / Provided under the CC-BY-SA license." (no version is named; there is no separate licence file). This folder and its circuits share alike. |
| Imported | 2026-11-29 |

1,657 messages of the English train, eval and test files (alarm, reminder, weather). Most of its 43,323 rows were already in the dataset or are equal to TOPv2 rows imported just before it. MTOP (same family) is held out in `syntax/eval/nlu/mtop/`: any message equal to one there is left out.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
