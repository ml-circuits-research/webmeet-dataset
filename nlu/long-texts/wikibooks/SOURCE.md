# wikibooks (held out)

| Field | Value |
| --- | --- |
| Source | English Wikibooks, Cookbook |
| URL | https://en.wikibooks.org/wiki/Cookbook (plain-text extracts of random Cookbook pages through the wiki's API, `tools/long-texts/fetch-wiki.py`) |
| Licence | CC BY-SA 4.0. Wikibooks:Copyrights (https://en.wikibooks.org/wiki/Wikibooks:Copyrights): "Most of Wikibooks' text is dual licensed under the Creative Commons Attribution-ShareAlike 4.0 International License ("CC BY-SA 4.0") ...". Attribution: Wikibooks contributors. |
| Citation | Wikibooks, Cookbook, https://en.wikibooks.org/wiki/Cookbook |
| Imported | 2026-11-29, held out (never trained on) |

6 rows: 6 paragraphs. Words per row: median 104, 90th percentile 389, longest 389; 866 words in all. Kinds: description 4, procedure 2.

What was taken: How-tos: the procedure of a recipe, its steps joined in order into one paragraph (`procedure`), and descriptive paragraphs (`description`). Ingredient lists left out.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
