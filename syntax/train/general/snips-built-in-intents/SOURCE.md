# snips-built-in-intents

| Field | Value |
| --- | --- |
| Source | SNIPS built-in intents (sonos/nlu-benchmark, 2016-12-built-in-intents) |
| URL | https://github.com/sonos/nlu-benchmark |
| Licence | CC0 1.0 Universal (repository licence) |
| Imported | 2026-11-28, found by a vibe scout (Mistral Large 4), licence read from the repository |

Changed: utterance texts only, deduplicated, spell-filtered. Cite Coucke et al. 2018 as above.

Added on 2026-11-29 (owner: the parts left out of the first import, in full): 1 message (file 0005), taken by `tools/nlu-import/select.mjs training` with the filters of the new imports (at least 3 words, at most 600 characters, no duplicate up to case, spaces and punctuation, nothing already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, the same spell filter).

The sop column is empty until a formalizer and a judge fill it.
