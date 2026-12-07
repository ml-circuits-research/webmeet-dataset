# magicbrush

| Field | Value |
| --- | --- |
| Source | MagicBrush (OSU NLP Group), Zhang et al., NeurIPS 2023 |
| URL | https://huggingface.co/datasets/osunlp/MagicBrush (column `instruction` only, through the datasets-server rows API; no images downloaded) |
| Licence | CC BY 4.0. Dataset card: `license: cc-by-4.0`. |
| Imported | 2026-11-29 |

7,147 image-editing instructions of the train split. Every editing session (image) that has an instruction in the held-out `syntax/eval/nlu/magicbrush/` is left out whole.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
