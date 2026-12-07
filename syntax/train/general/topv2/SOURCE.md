# topv2

| Field | Value |
| --- | --- |
| Source | TOPv2 (Facebook), Chen et al., 'Low-Resource Domain Adaptation for Compositional Task-Oriented Semantic Parsing', EMNLP 2020 |
| URL | https://fb.me/TOPv2Dataset ; https://dl.fbaipublicfiles.com/topv2/TOPv2_Dataset.zip (`<domain>_<split>.tsv`, column `utterance`) |
| Licence | CC BY-SA 4.0, confirmed inside the zip: `LICENSE` starts "Attribution-ShareAlike 4.0 International" (the same file as MTOP's), and `README` says "Provided under the CC-BY-SA license." This folder and its circuits are under CC BY-SA 4.0. |
| Imported | 2026-11-29 |

134,829 messages of the train, eval and test files of the 8 domains (alarm, event, messaging, music, navigation, reminder, timer, weather); the low-resource splits repeat these rows and were not read. MTOP (same family) is held out in `syntax/eval/nlu/mtop/`: any message equal to one there, up to case, spaces and punctuation, is left out.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
