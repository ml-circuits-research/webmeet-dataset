# clinc150

| Field | Value |
| --- | --- |
| Source | CLINC150 (oos-eval), Larson et al., EMNLP 2019 |
| URL | https://github.com/clinc/oos-eval |
| Licence | Creative Commons Attribution 3.0 Unported (CC BY 3.0) |
| Imported | 2026-11-28, found by a vibe scout (Mistral Large 4), licence read from the repository |

Changed: only the utterance texts were taken (no intent labels), deduplicated, and messages that the symbolic-spell checker would change were left out (spelling is a separate step). Please cite: Larson et al., 'An Evaluation Dataset for Intent Classification and Out-of-Scope Prediction', EMNLP 2019.

Added on 2026-11-29 (owner: the parts left out of the first import, in full): 177 messages (files 0218 to 0219) from every variant of oos-eval (`data_full`, `data_small`, `data_imbalanced`, `data_oos_plus`; not the Wikipedia sentences), taken by `tools/nlu-import/select.mjs training` with the filters of the new imports (at least 3 words, at most 600 characters, no duplicate up to case, spaces and punctuation, nothing already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, the same spell filter).

The sop column is empty until a formalizer and a judge fill it.
