# massive-train: spoken assistant requests for training

Utterances of MASSIVE's en-US train partition ("wake me up at five am this week", "what's the weather like in
chicago tomorrow"), added on 2026-12-02 by the owner's decision, for the spoken style the training set lacked
(numbers and times written as words, lower case with no punctuation, newspaper and app names). The held-out
`syntax/eval/nlu/massive/` (from the test and dev partitions) stays held out.

| Field | Value |
| --- | --- |
| Source | MASSIVE 1.0 (Amazon), locale en-US |
| URL | https://github.com/alexa/massive ; data file https://amazon-massive-nlu-dataset.s3.amazonaws.com/amazon-massive-dataset-1.0.tar.gz (`1.0/data/en-US.jsonl`, field `utt`, partition `train`) |
| Licence | CC BY 4.0. `1.0/LICENSE` in the archive: "Copyright Amazon.com Inc. or its affiliates." followed by "Attribution 4.0 International". `1.0/NOTICE.md`: MASSIVE includes text data from SLURP, which is licensed under CC BY 4.0. |
| Citation | FitzGerald et al., 'MASSIVE: A 1M-Example Multilingual Natural Language Understanding Dataset', ACL 2023; Bastianelli et al., 'SLURP: A Spoken Language Understanding Resource Package', EMNLP 2020 |
| Imported | 2026-12-02, for training |
| Rows | 8,758 in 88 files of at most 100 rows |

Utterance texts only, as written (lower case, no final punctuation). SLURP and HWU64, which share texts with MASSIVE,
are still not imported.

## What was taken

The en-US train partition has 11,514 utterances. The choice (seed `coverage-2026-12-02`, no language model):

| Left out | Utterances |
| --- | ---: |
| Text in `syntax/eval/nlu/` (held out), compared up to case, spaces and punctuation | 52 |
| Text in MASSIVE's test or dev partition, though not chosen for `syntax/eval/nlu/` | 13 |
| Text already in `syntax/train/` or `legacy/` | 675 |
| Duplicates inside the partition | 37 |
| Fewer than 3 words | 516 |
| A text the symbolic-spell checker (strategy `trained-model`) would change, as in the other imports (many are names or the wake word "olly") | 1,453 |
| No valid circuit after two Codex calls and a second chance | 3 |
| No verdict of the self-check | 7 |

8,768 utterances were chosen, the 18 scenarios taking turns; 8,758 are here. The texts were checked again against
`syntax/eval/nlu/`, `syntax/train/` and `legacy/` just before the files were written.

## How it was labelled

As `nvbench-train/`, `banking77-train/` and `syntax/eval/nlu/`, with the same prompt and rules files:

| Step | Command | Result |
| --- | --- | --- |
| Write | `soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs <part> --rows 200`, at most 4 Codex processes | 8,765 of 8,768 circuits pass `validateSyntax(text, sop).valid` |
| Self-check | `judge-batch.mjs <part>.judge.csv --mode full --rows 200` | 8,758 judged: 8,688 accepted (L8), 70 rejected, each with a valid correction; 7 with no verdict |
| Keep | | the accepted circuit, or the judge's correction |

The model was `gpt-6.2-sol` at medium effort, for the writer and the judge. `source` and `accepted_by` are `codex`.
The self-check is the same model judging its own circuits, so it is not an independent measure of quality.

The work files (the chosen utterances, the Codex parts, circuits, verdicts and logs, and the selection and build
scripts) are local, in `imported/_work/coverage-2026-12-02/`, not in git.
