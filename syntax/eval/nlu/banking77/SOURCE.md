# banking77 (held out)

| Field | Value |
| --- | --- |
| Source | Banking77 (PolyAI) |
| URL | https://github.com/PolyAI-LDN/task-specific-datasets (`banking_data/test.csv`) |
| Licence | CC BY 4.0. README: "The datasets shared on this repository are licensed under the license found in the LICENSE file."; `LICENSE` starts "Attribution 4.0 International". |
| Citation | Casanueva et al., 'Efficient Intent Detection with Dual Sentence Encoders', NLP4ConvAI 2020 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 1,500 customer messages of the test split, sampled evenly across the 77 intents. Left out:
- messages that do not stand alone;
- duplicates and messages already in the dataset;
- messages the spell checker would change (see `../README.md`).

The train split is imported for training in `syntax/train/general/banking77-train/` (owner's decision of 2026-12-02); no text of this folder or of the test split is there.
