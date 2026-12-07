# Real segments labelled by reader agreement and by a judge

Training labels for the syntax readers on real user text: sentences, list items and other segments cut from real user turns of WildChat, OpenAssistant oasst2 and GSM8K (training split only; the pool is described in [../real-turns-pending/README.md](../real-turns-pending/README.md)). Each segment was read by two readers of soplang-nlu, spaCy and rVSS, and its circuit is kept here when one of these holds:

| How it was accepted | What it means |
| --- | --- |
| `agreement` | Both readers wrote a valid circuit with the same core (the form the benchmark compares). The row holds spaCy's circuit; `source` is `spacy+rvss`. No judge read it. |
| `judge-codex-written` | No reader's circuit was accepted; Codex `gpt-6.2-sol` wrote a circuit (`source` is `codex`, `tests/benchmark/syntax/codex/write-batch.mjs`, low effort) and a separate Codex judge call (medium effort, verdict mode) accepted it. |
| `judge-deepseek` | Long-segment run (2026-12-05): spaCy's circuit, never judged before, accepted by DeepSeek `deepseek-v4-1-flash-1017` through Mistral Vibe (thinking low, verdict mode of `judge-batch.mjs`). `source` is `spacy`. |
| `judge-deepseek-written` | Long-segment run (2026-12-05): no reader's circuit accepted; Codex `gpt-6.2-sol` wrote a circuit (low effort) and DeepSeek (as above) accepted it. `source` is `codex`. |
| `judge` | The readers wrote different circuits (or only one reader wrote a valid one) and the judge (Codex `gpt-6.2-sol`, medium effort, verdict mode of soplang-nlu `tests/benchmark/syntax/codex/judge-batch.mjs`) accepted the circuit of `source` (`spacy` or `rvss`). When both readers' different circuits were accepted, spaCy's is in `sop` and rVSS's in `sop2`. |

**This folder grows.** It is written by `node tools/real-turns/route-segments.mjs export` from the readings and verdicts kept locally under `imported/_work/real-segments-v1/` (not in git). A re-run keeps the rows already here in their order, fills a second circuit when a new verdict accepts one, and appends new rows; so far 314 of the 314 pool files are read by both readers. Last export: 2026-12-05.

## Counts

| Source | Rows (files) |
| --- | ---: |
| gsm8k | 12,322 (124) |
| oasst2 | 4,602 (47) |
| wildchat | 20,838 (209) |
| All | 37,762 |

| Accepted by | Rows |
| --- | ---: |
| agreement | 20,830 |
| judge, spaCy's circuit in `sop` | 6,556 |
| judge, rVSS's circuit in `sop` (spaCy's rejected or missing) | 616 |
| judge-codex-written: no reader's circuit accepted; Codex (`gpt-6.2-sol`) wrote the circuit and a separate Codex judge call accepted it (`source` is `codex`) | 5,404 |
| judge-deepseek: spaCy's circuit accepted by DeepSeek (long-segment run) | 0 |
| judge-deepseek-written: Codex wrote the circuit and DeepSeek accepted it (long-segment run) | 4,356 |
| rows with a second accepted circuit in `sop2` | 0 |

Rows by length of the segment in words (split at spaces), 1-5 / 6-10 / 11-20 / 21-40 / 41 or more:

| Accepted by | Rows by length |
| --- | --- |
| agreement | 4,231 (20.3%) / 9,620 (46.2%) / 6,355 (30.5%) / 616 (3.0%) / 8 (0.0%) |
| judge | 507 (7.1%) / 1,553 (21.7%) / 3,404 (47.5%) / 1,643 (22.9%) / 65 (0.9%) |
| judge-codex-written | 0 (0.0%) / 0 (0.0%) / 761 (14.1%) / 4,643 (85.9%) / 0 (0.0%) |
| judge-deepseek | 0 (0%) / 0 (0%) / 0 (0%) / 0 (0%) / 0 (0%) |
| judge-deepseek-written | 17 (0.4%) / 301 (6.9%) / 2,129 (48.9%) / 576 (13.2%) / 1,333 (30.6%) |

## Stated quality

The judge graded a calibration sample drawn at random from every class (the same segments form the fixed dev set of soplang-nlu `eval-results/2026-12-04-real-segments-dev/`, which is therefore left out here). Grades L8, L9 and L10 accept a circuit; L1 to L6 reject it with the kind of error.

| Class of segment | Circuits the judge accepted |
| --- | --- |
| agree: the readers wrote the same core (the rows accepted by `agreement`; their expected share of acceptable circuits) | 285 of 300 (95.0%) |
| differ: spaCy's circuit | 205 of 300 (68.3%) |
| differ: rVSS's circuit | 92 of 300 (30.7%) |
| one valid circuit only, spaCy's | 47 of 74 (63.5%) |
| one valid circuit only, rVSS's | 0 of 3 (0.0%) |

On the larger judged set (the rows accepted by `judge`): first stage, spaCy's circuit of every differ and one segment; second stage, rVSS's circuit where the judge rejected spaCy's or spaCy had none.

| Stage and source | Circuits the judge accepted |
| --- | --- |
| spaCy, gsm8k | 2,376 of 3,081 (77.1%) |
| spaCy, oasst2 | 734 of 1,109 (66.2%) |
| spaCy, wildchat | 3,453 of 6,824 (50.6%) |
| rVSS, gsm8k | 0 of 0 (-%) |
| rVSS, oasst2 | 134 of 370 (36.2%) |
| rVSS, wildchat | 486 of 2,322 (20.9%) |

Circuits written by Codex for segments without an accepted reader circuit (longest first, 15 to 40 words, WildChat first) and judged by Codex (`gpt-6.2-sol`, medium effort, verdict mode of `judge-batch.mjs`, a fresh call that does not see the writer's reasoning):

| Source | Circuits the judge accepted (written) |
| --- | --- |
| gsm8k | 0 of 0 judged (0 written) |
| oasst2 | 0 of 0 judged (0 written) |
| wildchat | 5,442 of 5,930 judged (5,930 written) |

Why the written circuits are judged by Codex, not by Claude Opus: on the 300 calibration circuits of spaCy in the differ class the Opus judge agreed with the Codex verdicts on 85% (low effort; 89% at medium effort) and accepted 38 of the 95 circuits Codex rejected (40%; 34 at medium effort), while rejecting 7 of 205 that Codex accepted. Looking at those cases, Codex's rejections were mostly right: the Opus judge is more lenient, and it accepted 95% of the first written circuits. So the written circuits are judged by Codex like the readers' circuits; the Opus verdicts on the first 647 written circuits are kept locally for the comparison and not used.

Long-segment run (2026-12-05, soplang-nlu `eval-results/2026-12-05-long-labels/`): 4,356 rows accepted by `judge-deepseek-written`, from segments of 41 or more words, segments with long lists, segments where brainVSS c13 and spaCy disagree and segments with constructions c13 gets wrong. DeepSeek is more lenient than the Codex judge on these circuits: on 100 earlier long circuits written by Codex (half accepted, half rejected by the Codex judge) it accepted 50 of the 50 Codex accepted and 44 of the 50 Codex rejected. Codex rejected about 8% of the circuits it wrote in the earlier run, so roughly 7% of these rows are expected to be circuits the Codex judge would reject. The cheaper route (spaCy's circuit accepted by DeepSeek, without Codex) was not used: DeepSeek accepted 14 of 50 long and 28 of 50 short spaCy circuits that Codex rejected.

A judge's acceptance is a verdict of one model, not a human annotation. Rows accepted by agreement had no judge: about one in twenty is expected to be wrong.

## Left out

| Reason | Segments |
| --- | ---: |
| In the real-segment dev set (soplang-nlu `eval-results/2026-12-04-real-segments-dev/`) | 679 |
| Matches an evaluation text (webmeet-dataset `syntax/eval/nlu/`, the inputs of soplang-nlu `eval-results/2026-12-04-official-2/`, `2026-12-04-official-3/` (`read.csv`, `pieces.csv`, `nlu.csv`, `labels.csv`) and `2026-12-03-public-prompts/`, the locked dev and fresh-f lists of the v11 brainVSS export), whole or as a sentence or line of it, after lower-casing and collapsing spaces, or as letters and digits only | 557 |
| Text already labelled elsewhere in `syntax/train/` | 65 |
| Repeats a text already taken (exact text) | 0 |
| Neither reader wrote a valid circuit (`validateSyntax`) | 1 |
| Agreement that the judge rejected (calibration only) | 0 |
| Judged, no circuit accepted | 1,214 |
| Not judged yet, or waiting for the second stage (rVSS after a rejected spaCy circuit) | 22,257 |

## Sources and licences

| Source | Licence |
| --- | --- |
| [WildChat-1M](https://huggingface.co/datasets/allenai/WildChat-1M), Zhao et al., Allen Institute for AI (2024): first user turns | [ODC-BY-1.0](wildchat/LICENSE) ([attribution](wildchat/ATTRIBUTION.md)) |
| [OpenAssistant oasst2](https://huggingface.co/datasets/OpenAssistant/oasst2), OpenAssistant contributors and Köpf et al. (2023): human prompter messages | [Apache-2.0](oasst2/LICENSE) ([attribution](oasst2/ATTRIBUTION.md)) |
| [GSM8K](https://huggingface.co/datasets/openai/gsm8k), OpenAI and Cobbe et al. (2021): questions of the train split | [MIT](gsm8k/LICENSE) ([attribution](gsm8k/ATTRIBUTION.md)) |

Each row's text and circuit carry its source's licence. [sources.jsonl](sources.jsonl) identifies every row by file and row number with the SHA-256 of its text, the upstream ID (`source_id`), the turn it was cut from (`turn`: file and row of `../real-turns-pending/`), the segment's place in the turn (`segment`, from 0), its class and licence. Changes: the turn was cut into segments and the syntax annotation was added; the words are the source's.
