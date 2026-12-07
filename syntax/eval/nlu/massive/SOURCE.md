# massive (held out)

| Field | Value |
| --- | --- |
| Source | MASSIVE 1.0 (Amazon), locale en-US |
| URL | https://github.com/alexa/massive ; data file https://amazon-massive-nlu-dataset.s3.amazonaws.com/amazon-massive-dataset-1.0.tar.gz (`1.0/data/en-US.jsonl`, field `utt`) |
| Licence | CC BY 4.0. `1.0/LICENSE` in the archive: "Copyright Amazon.com Inc. or its affiliates." followed by "Attribution 4.0 International". `1.0/NOTICE.md`: "MASSIVE was created by translating and localizing the English text data from SLURP into 50 languages. Additionally, some of the text data from SLURP is included as part of MASSIVE. SLURP is licensed under CC BY 4.0." |
| Citation | FitzGerald et al., 'MASSIVE: A 1M-Example Multilingual Natural Language Understanding Dataset', ACL 2023; Bastianelli et al., 'SLURP: A Spoken Language Understanding Resource Package', EMNLP 2020 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 4,000 utterances of the en-US test (2,374) and dev (1,626) partitions, sampled evenly across the 18
scenarios. The train partition was not needed here; it is imported for training in `syntax/train/general/massive-train/` (owner's decision of 2026-12-02), with no text of this folder or of the test and dev partitions. Utterance texts only, as written (lower case, no final punctuation).

Left out:
- messages that do not stand alone (see `../README.md`);
- duplicates and messages already in `syntax/train/` or `legacy/`;
- 589 messages the spell checker would change. Many of these are names or the wake word "olly", not typos.

Overlap: MASSIVE, SLURP and HWU64 are one family of texts, so SLURP and HWU64 are never imported for training.
