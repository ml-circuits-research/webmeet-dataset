# wikibooks (long texts)

| Field | Value |
| --- | --- |
| Source | English Wikibooks, Cookbook |
| URL | https://en.wikibooks.org/wiki/Cookbook (plain-text extracts of random Cookbook pages through the wiki's API, `tools/long-texts/fetch-wiki.py`) |
| Licence | CC BY-SA 4.0. Wikibooks:Copyrights (https://en.wikibooks.org/wiki/Wikibooks:Copyrights): "Most of Wikibooks' text is dual licensed under the Creative Commons Attribution-ShareAlike 4.0 International License ("CC BY-SA 4.0") ...". Attribution: Wikibooks contributors. |
| Citation | Wikibooks, Cookbook, https://en.wikibooks.org/wiki/Cookbook |
| Imported | 2026-11-29 |

157 rows: 157 paragraphs. Words per row: median 70, 90th percentile 175, longest 289; 14,213 words in all. Kinds: description 117, procedure 40.

What was taken: How-tos: the procedure of a recipe, its steps joined in order into one paragraph (`procedure`), and descriptive paragraphs (`description`). Ingredient lists left out.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
