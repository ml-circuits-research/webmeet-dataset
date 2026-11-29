# docci (held out)

| Field | Value |
| --- | --- |
| Source | DOCCI: Descriptions of Connected and Contrasting Images (Google) |
| URL | https://google.github.io/docci (`https://storage.googleapis.com/docci/data/docci_descriptions.jsonlines`; no image downloaded) |
| Licence | CC BY 4.0. Dataset card (https://huggingface.co/datasets/google/docci), "Licensing Information": "CC BY 4.0"; `license: cc-by-4.0`. |
| Citation | Onoe et al., 'DOCCI: Descriptions of Connected and Contrasting Images', ECCV 2024 |
| Imported | 2026-11-29, held out (never trained on) |

12 rows: 12 paragraphs. Words per row: median 90, 90th percentile 275, longest 367; 1,496 words in all. Kinds: scene-description 12.

What was taken: Detailed descriptions of photographs written by annotators (`scene-description`): where things are, their colours, what is in front of and behind what. One description per photograph.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
