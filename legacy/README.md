# Legacy

Data kept for history and for the tools that still read it. Nothing here is worked on; nothing here is a benchmark.
**Nothing here is training data**: a path with a folder named `legacy` is refused for training by `tools/eval-rule.mjs`
and soplang-nlu `lib/dataset-paths.mjs`; the scripts that read it as a reference are listed in the
[map](../README.md#train-and-eval-one-rule).

| Folder or file | What it is | Where it came from |
| --- | --- | --- |
| [`semantic/`](semantic/README.md) | The WebMeet messages with their semantic circuits (`w.request` and related worlds), the first layer of this dataset. `syntax/train/<tab>/` mirrors it: same paths, same messages, same order | `semantic/` (moved here on 2026-11-28) |
| [`annotations-nlu-v1/`](annotations-nlu-v1/README.md) | The reviewed native NLU readings of the first schema (`nlu`), their batches and conversions | `annotations/nlu/v1/` (moved 2026-12-07) |
| `annotations-syntax-v1/verified/` | Labels of `syntax/train/general/` accepted by a verifier's score (rule b, 2026-11-29) | `annotations/syntax/v1/verified/` (moved 2026-12-07) |
| `annotations-syntax-v1/reference/` | Syntax references rewritten from accepted `nlu` circuits (`reference-nlu-v1.jsonl`) | `annotations/syntax/v1/reference/` (moved 2026-12-07) |
| [`rephrasing/`](rephrasing/README.md) | Clause cuts of real texts for the tiny cutter (train, dev, test written by language models, checked by code); its dev and test are the cutter's own model-selection splits, not a benchmark | `rephrasing/` (moved 2026-12-07) |
| `worker-log.md` | The log of the data worker sessions of 2026-11 | `worker-log.md` (moved 2026-12-07) |
| `overruled-verdicts/2026-11-29-codex-sol.jsonl` | 44 Codex Sol syntax judgments (85 lines) that disagree with the Claude Opus judgment that counts for the same reading; kept out of the cache because Opus is the stronger judge and, being dated later, they would win under "newest counts" | soplang-nlu `eval-results/2026-11-29-codex-remaining/not-imported-verdicts.jsonl` (moved 2026-12-07) |

The judges' verdicts of `annotations/syntax/v1/judged/` and `annotations/semantic-goal/judged/` were not moved here:
they became the verdict caches `syntax/verdicts/` and `semantic-goal/verdicts/` (every judgment kept; see their
READMEs).
