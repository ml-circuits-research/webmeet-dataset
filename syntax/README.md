# Syntax layer

Messages with their circuits in the `syntax` schema of soplang-nlu (clauses, nominals, relations, coordinations; the
schema: soplang-nlu `docs/syntax-schema.md`). The readers of soplang-nlu (spaCy, rVSS, brainVSS) are trained on
`train/` and measured on `eval/`.

## What is where

| Folder | What it holds |
| --- | --- |
| [`train/`](train/README.md) | **Training**: every labelled message, by source; files of at most 100 rows, every text once |
| `train/drawing`, `diagram`, `document`, `calendar` | The 179,584 WebMeet messages typed in the four tabs of the app; mirror of `../legacy/semantic/` (same paths, same messages, same order) |
| `train/general/<source>/` | Public corpora with permissive licences, generated messages, real segments of real turns; each folder has a `SOURCE.md` or `README.md` with origin, licence and counts |
| [`eval/nlu/`](eval/nlu/README.md) | **Held out**: 16,000 messages of eight public corpora and 263 long texts, labelled by Codex with a second Codex pass |
| [`eval/real-turns/`](eval/real-turns/README.md) | **Held out**: 1,600 real user turns (WildChat-1M, MT-Bench, IFEval, oasst2, GSM8K, ARC), read whole by the official benchmark |
| [`verdicts/`](verdicts/README.md) | The verdict cache: every circuit a judge read, accepted or rejected |
| [`verdicts-provisional/`](verdicts-provisional/README.md) | How the provisional labels (`pick`) were chosen; provenance files local only |

**The rule:** a folder named `eval` never reaches training (`../README.md`, "Train and eval").

## The columns

| Column | Contents |
| --- | --- |
| `text` | The message, exactly as typed |
| `sop` | Its circuit, one wire per line; empty when no circuit is settled yet |
| `source` | Who wrote the circuit: the readers joined by `+`, or `judge` |
| `accepted_by` | How far it can be trusted (`../README.md`, "How judgments become labels") |
| `sop2`, `source2`, `accepted_by2`, `sop3`, `source3`, `accepted_by3` | Optional further acceptable circuits (variants); a reader is right on a message when it writes any of them |

Details of variants and labels: [`train/README.md`](train/README.md).

## The official benchmark

| Part | Drawn from |
| --- | --- |
| NLU messages | A fresh 10% of `eval/nlu/` at every run |
| Real turns | A fresh 10% of `eval/real-turns/sample.jsonl`, each turn cut into pieces and read |
| Verdicts | Looked up in `verdicts/` first; only new circuits go to a judge |

Runner and protocol: soplang-nlu `tests/benchmark/syntax/official/run-v4.mjs` and `docs/validation/official-benchmark.md`.

## State (2026-12-07)

| Item | State |
| --- | --- |
| `train/` | 1,319,790 distinct messages |
| `eval/` | 16,263 NLU messages, 1,600 real turns |
| `verdicts/` | 746,351 judgments of 743,545 readings, 581 MB in 256 files |
| `layers.mjs check` | 421 known problems, all older than this layout: 178 repeated messages and 242 files over 100 messages in `train/general/`, and 1 MASSIVE message of `eval/nlu/` that is also a training message |
