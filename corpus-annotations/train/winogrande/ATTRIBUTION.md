# WinoGrande (corpus-annotations/train/winogrande)

| | |
| --- | --- |
| Source | WinoGrande 1.1 (AllenAI) — https://github.com/allenai/winogrande (repository commit `727e837f77521ef38bcc56df3b275c8da43f45af`); data `https://storage.googleapis.com/ai2-mosaic/public/winogrande/winogrande_1.1.zip` (the URL in the repository's download script, fetched directly; SHA-256 `3619ab104d8be2977b25c90ff420cb42d491707dcc75362a1e5d22bc082b7318`), downloaded 2026-12-08 |
| Licence | dataset CC BY (repository README: "The dataset is licensed under CC-BY"; README in the zip: "CC BY 2.0"); code Apache 2.0 — https://github.com/allenai/winogrande/blob/master/LICENSE and README.md. Statement and LICENSE copied as `LICENSE` |
| Taken | train_xl.jsonl (40,398) and dev.jsonl (1,267), all into `train/winogrande/` |
| Left out | test.jsonl: its answers are hidden (leaderboard), so it has no label; train_xs/s/m/l and train_debiased are subsets of train_xl |
| Converter | `tools/corpus-annotations/winogrande.py`, mapping `corpus-annotations/mappings/winogrande.json` |

## Citation

```bibtex
@article{sakaguchi2019winogrande,
    title={WinoGrande: An Adversarial Winograd Schema Challenge at Scale},
    author={Sakaguchi, Keisuke and Bras, Ronan Le and Bhagavatula, Chandra and Choi, Yejin},
    journal={arXiv preprint arXiv:1907.10641},
    year={2019}
}
```

## What was taken and how

Each item is one sentence with a blank `_` where a pronoun would stand, two candidate names (option1, option2) and the
answer (1 or 2). Twin sentences differ by one or two trigger words and flip the answer. `input` = the sentence with its
`_` (the pronoun that would fill it is not in the data), `context` empty, `source_id` = qID, `split` = train_xl or dev,
`domain` = commonsense, `original` = the source record (qID, sentence, option1, option2, answer).

One refs entry, kind `blank`: `word: "_"`, `refers: same`, antecedent = the answer option with its offsets (the
occurrence nearest before the blank, else the first after it, then `cataphora: true`), `candidates` = [option1,
option2], `where` piece, `distance` in-piece. 132 answers do not appear verbatim in the sentence (offsets missing).

## Known mismatches

- `blank` is not a pronoun: a reader that trains on `reference` entries must fill the blank (e.g. with he/she/they/it)
  or skip these rows. The rows test commonsense choice between two names, not pronoun form agreement.
- dev is in `train/` (only the official test split may go to `eval/`, and it has no answers).
