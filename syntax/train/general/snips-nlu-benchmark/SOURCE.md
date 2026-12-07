# snips-nlu-benchmark

| Field | Value |
| --- | --- |
| Source | SNIPS NLU benchmark 2017 (sonos/nlu-benchmark), Coucke et al. 2018 |
| URL | https://github.com/sonos/nlu-benchmark |
| Licence | CC0 1.0 Universal |
| Imported | 2026-11-28, found by a vibe scout (Mistral Large 4), licence read from the repository |

Changed: utterance texts only, deduplicated, spell-filtered. The source asks publications to cite Coucke et al., 'Snips Voice Platform', arXiv:1805.10190.

Added on 2026-11-29 (owner: the parts left out of the first import, in full): 1,443 messages (files 0129 to 0143) from `train_<intent>.json`, `train_<intent>_full.json` and `validate_<intent>.json` of the 7 intents of 2017-06-custom-intent-engines, taken by `tools/nlu-import/select.mjs training` with the filters of the new imports (at least 3 words, at most 600 characters, no duplicate up to case, spaces and punctuation, nothing already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, the same spell filter).

The sop column is empty until a formalizer and a judge fill it.
