# wikinews (held out)

| Field | Value |
| --- | --- |
| Source | English Wikinews |
| URL | https://en.wikinews.org (plain-text extracts of random articles through the wiki's API, `tools/long-texts/fetch-wiki.py`) |
| Licence | CC BY 2.5 or CC BY 4.0. Wikinews:Copyright (https://en.wikinews.org/wiki/Wikinews:Copyright): "All material published on Wikinews after December 16, 2024 is licensed under the terms of the Creative Commons Attribution 4.0 ..." and "Material published prior December 16, 2024 but after September 25, 2005 is licensed under the terms of the Creative Commons Attribution 2.5 ...". Attribution: Wikinews contributors. |
| Citation | Wikinews, the free news source, https://en.wikinews.org |
| Imported | 2026-11-29, held out (never trained on) |

10 rows: 10 paragraphs. Words per row: median 77, 90th percentile 218, longest 218; 951 words in all. Kinds: news-report 10.

What was taken: Paragraphs of news reports (`news-report`), at most 2 per article, datelines and source lists left out, and whole articles as documents when an article has at least 1,000 words.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
