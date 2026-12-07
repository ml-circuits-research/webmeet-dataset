# banking77-train: bank customer messages for training

Customer messages of Banking77's train split ("I just topped off my card, will I be charged for it?", "Why is my
cash withdrawal still not showing?"), added on 2026-12-02 by the owner's decision because the training set had almost
none of the banking vocabulary (top up, topped off, card payment declined). The held-out `syntax/eval/nlu/banking77/` (from the
test split) stays held out.

| Field | Value |
| --- | --- |
| Source | Banking77 (PolyAI) |
| URL | https://github.com/PolyAI-LDN/task-specific-datasets (`banking_data/train.csv`, field `text`) |
| Licence | CC BY 4.0. README: "The datasets shared on this repository are licensed under the license found in the LICENSE file."; `LICENSE` starts "Attribution 4.0 International". |
| Citation | Casanueva et al., 'Efficient Intent Detection with Dual Sentence Encoders', NLP4ConvAI 2020 |
| Imported | 2026-12-02, for training |
| Rows | 9,574 in 96 files of at most 100 rows |

## What was taken

The train split has 10,003 messages. The choice (seed `coverage-2026-12-02`, no language model):

| Left out | Messages |
| --- | ---: |
| Text in `syntax/eval/nlu/` (held out), compared up to case, spaces and punctuation | 11 |
| Text in Banking77's test split, though not chosen for `syntax/eval/nlu/` | 14 |
| Text already in `syntax/train/` or `legacy/` | 27 |
| Duplicates inside the split | 31 |
| Fewer than 3 words | 6 |
| A text the symbolic-spell checker (strategy `trained-model`) would change, as in the other imports | 319 |
| No valid circuit after two Codex calls and a second chance | 2 |
| No verdict of the self-check | 19 |

9,595 messages were chosen, the 77 intents taking turns; 9,574 are here. The texts were checked again against
`syntax/eval/nlu/`, `syntax/train/` and `legacy/` just before the files were written.

## How it was labelled

As `nvbench-train/` and `syntax/eval/nlu/`, with the same prompt and rules files:

| Step | Command | Result |
| --- | --- | --- |
| Write | `soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs <part> --rows 200` (250 for the first four parts), at most 4 Codex processes | 9,593 of 9,595 circuits pass `validateSyntax(text, sop).valid` |
| Self-check | `judge-batch.mjs <part>.judge.csv --mode full --rows 200` | 9,574 judged: 9,349 accepted (L8), 225 rejected, each with a valid correction; 19 with no verdict |
| Keep | | the accepted circuit, or the judge's correction |

The model was `gpt-6.2-sol` at medium effort, for the writer and the judge. `source` and `accepted_by` are `codex`.
The self-check is the same model judging its own circuits, so it is not an independent measure of quality.
Hesitation words, if any, are `discourse` of their clause (convention of 2026-12-02).

The work files (the chosen messages, the Codex parts, circuits, verdicts and logs, and the selection and build
scripts) are local, in `imported/_work/coverage-2026-12-02/`, not in git.
