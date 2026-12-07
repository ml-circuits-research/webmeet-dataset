# wikipedia (held out)

| Field | Value |
| --- | --- |
| Source | English Wikipedia |
| URL | https://en.wikipedia.org (plain text of the 2023-11-01 dump, read through the datasets-server rows API of https://huggingface.co/datasets/wikimedia/wikipedia, config `20231101.en`, by `tools/long-texts/fetch-hf-rows.py`). The URL of every document is in `documents.jsonl`. |
| Licence | CC BY-SA 4.0 (Wikimedia Terms of Use; the dataset card of wikimedia/wikipedia: "licensed under the GNU Free Documentation License (GFDL) and the Creative Commons Attribution-Share-Alike 3.0 License"). Attribution: the Wikipedia contributors of each article. |
| Citation | Wikimedia Foundation, Wikimedia Downloads, https://dumps.wikimedia.org |
| Imported | 2026-11-29, held out (never trained on) |

25 rows: 3 paragraphs and 1 documents (22 paragraph rows; `documents.jsonl` keeps their order, with 1 paragraphs that are not rows (already in the dataset, repeated, or with a spelling the checker would change)). Words per row: median 63, 90th percentile 161, longest 171; 1,879 words in all. Kinds: encyclopedic 25.

What was taken: Paragraphs of random articles of at least 9,000 characters (`encyclopedic`), at most 2 per article, and whole articles as documents (up to 3,000 words). An article is on one side only.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
