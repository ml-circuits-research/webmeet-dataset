# sgd

| Field | Value |
| --- | --- |
| Source | Schema-Guided Dialogue (SGD), Google Research, Rastogi et al., AAAI 2020 |
| URL | https://github.com/google-research-datasets/dstc8-schema-guided-dialogue |
| Licence | Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0): this folder and anything derived from it (its circuits) are under CC BY-SA 4.0 |
| Imported | 2026-11-28, found by a vibe scout (Mistral Large 4), licence read from the repository |

Changed: user turns only, deduplicated, at most 30,000 taken, messages the symbolic-spell checker would change left out. Please cite Rastogi et al. 2020 (AAAI) and Lee et al. 2022 (SGD-X).

Added on 2026-11-29 (owner: the parts left out of the first import, in full): 121,206 messages (files 0285 to 1497), the user turns of every dialogue of train, dev and test beyond the first 30,000, taken by `tools/nlu-import/select.mjs training` with the filters of the new imports (at least 3 words, at most 600 characters, no duplicate up to case, spaces and punctuation, nothing already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, the same spell filter).

The sop column is empty until a formalizer and a judge fill it.
