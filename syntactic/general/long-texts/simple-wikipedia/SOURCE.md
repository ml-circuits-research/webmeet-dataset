# simple-wikipedia (long texts)

| Field | Value |
| --- | --- |
| Source | Simple English Wikipedia |
| URL | https://simple.wikipedia.org (plain text of the 2023-11-01 dump, read through the datasets-server rows API of https://huggingface.co/datasets/wikimedia/wikipedia, config `20231101.simple`, by `tools/long-texts/fetch-hf-rows.py`; a few articles through the wiki's API, `tools/long-texts/fetch-wiki.py`). The URL of every document is in `documents.jsonl`. |
| Licence | CC BY-SA 4.0 (Wikimedia Terms of Use: text "available under the Creative Commons Attribution-ShareAlike 4.0 License"; the dataset card of wikimedia/wikipedia: "licensed under the GNU Free Documentation License (GFDL) and the Creative Commons Attribution-Share-Alike 3.0 License"). Attribution: the Wikipedia contributors of each article (its page history). |
| Citation | Wikimedia Foundation, Wikimedia Downloads, https://dumps.wikimedia.org |
| Imported | 2026-11-29 |

931 rows: 291 paragraphs and 15 documents (640 paragraph rows; `documents.jsonl` keeps their order, with 21 paragraphs that are not rows (already in the dataset, repeated, or with a spelling the checker would change)). Words per row: median 44, 90th percentile 98, longest 310; 45,237 words in all. Kinds: encyclopedic 931.

What was taken: Paragraphs of random articles of at least 6,000 characters (`encyclopedic`), at most 3 per article, and whole articles as documents (up to 3,000 words, sections in order, headings and lists left out). An article is on one side only.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
