# nlupp

| Field | Value |
| --- | --- |
| Source | NLU++ (PolyAI), Casanueva et al., 'NLU++: A Multi-Label, Slot-Rich, Generalisable Dataset for Natural Language Understanding in Task-Oriented Dialogue', Findings of NAACL 2022 |
| URL | https://github.com/PolyAI-LDN/task-specific-datasets (`nlupp/data/{banking,hotels}/fold*.json`, field `text`) |
| Licence | CC BY 4.0. README: "The datasets shared on this repository are licensed under the license found in the LICENSE file."; `LICENSE` starts "Attribution 4.0 International". |
| Imported | 2026-11-29 |

2,602 messages of the banking and hotels folds.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
