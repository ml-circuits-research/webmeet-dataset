# Real-text units formalised step by step, without a judge (real-text-units)

Training labels for the syntax readers (brainVSS) on real text: the units that the question-answer formaliser labelled
for the brainVSS training of 2026-12-06/07 and that were kept until 2026-12-07 only in soplang-nlu `.local-data/silver/`
(owner, 2026-12-07: generated labels belong in the dataset, not in side files).

**This folder is written by code** (`tools/real-prose/export-units.mjs`). Do not edit the CSV files by hand; a new
export rewrites them.

## Where the units come from

| Origin (`origin` in sources.jsonl) | Units | How they were chosen |
| --- | --- | --- |
| `targeted piece` | soplang-nlu `.local-data/silver/targeted/units-deepseek.jsonl`, `units-qwen.jsonl` | pieces of 8-40 words of training-side turns, chosen by the error patterns of the c21 diagnosis and by disagreement between brainVSS and rVSS (soplang-nlu `eval-results/2026-12-06-targeted-data/`) |
| `new real-text piece, unit whole` or `... unit piece` | soplang-nlu `.local-data/silver/newsrc/units-deepseek.jsonl`, `units-qwen.jsonl` | the units (whole segments and clause pieces of cut segments) of the new real-text pieces of `tools/real-prose/pieces.mjs`; most of them are rows of [../real-text-qa/](../real-text-qa/README.md) already |

Each unit was formalised by soplang-nlu `strategies/qa-formaliser/label-rows.mjs`: four narrow questions (clauses,
noun phrases, coordination, ties) to one engine, DeepSeek Flash (`deepseek-v4-1-flash-1017` through Vibe) or the local
Qwen4-35B-A3B; code builds the circuit and checks it with `validateSyntax`. No judge read it.

## The rows

`<source>/NNNN.csv`, 100 rows a file, columns `text, sop, source, accepted_by, checks`, and in a file where some row has
a further circuit also `sop2, source2, accepted_by2, sop3, source3, accepted_by3` (after `accepted_by`).

| Column | Value |
| --- | --- |
| `source` | the writer: `qa-formaliser:deepseek-flash` or `qa-formaliser:qwen4-35b-a3b` |
| `accepted_by` | `schema-valid`: the circuit passes `validateSyntax`; no judge read it |
| `sop2`, `sop3` | the other engine's circuit when both engines labelled the text and wrote different circuits |
| `checks` | what the formaliser's code checks doubted (`problem ...`, `flag ...`), empty when nothing |

[sources.jsonl](sources.jsonl): one line per row with the file and row, the SHA-256 of the text, the source corpus, the
upstream id (`source_id`), the kind of turn, the segment, the unit id, the targeted category (targeted pieces), the
licence and the url.

## What the export leaves out or puts elsewhere

| Case | What happens |
| --- | --- |
| a text equal to a text of another folder of `syntactic/` | no new row; when its circuit differs from that row's variants and the row has fewer than three, it becomes the row's next variant (`sop2`/`sop3`, accepted_by `schema-valid`) |
| a text labelled by both engines | one row; DeepSeek's circuit first, a different Qwen circuit as `sop2` |
| an evaluation text | left out: a text of `nlu/`, or equal (letters and digits) to a text, sentence or line of an evaluation file of soplang-nlu (official benchmarks 1-4, public prompts, real-segments dev, qa-formaliser, qa-pipeline, the diagnoses, one-judge, `tests/benchmark/`, the v11 dev lists), or sharing a run of 8 words with one, or whose hash is in the evaluation inventory of the real turns |
| a unit with no valid circuit | left out |

## Sources and licences

Each row's text and circuit carry its source's licence; the licence files are in each source folder. Changes: the
text was cut into segments and pieces, and the syntax annotation was added; the words are the source's.

| Folder | Source | Licence |
| --- | --- | --- |
| `wildchat/` | [WildChat-1M](https://huggingface.co/datasets/allenai/WildChat-1M), Allen Institute for AI: training side (outside the evaluation hash bucket) | ODC-BY-1.0 |
| `oasst2/` | [OpenAssistant oasst2](https://huggingface.co/datasets/OpenAssistant/oasst2): train split | Apache-2.0 |
| `gsm8k/` | [GSM8K](https://huggingface.co/datasets/openai/gsm8k): train split | MIT |
| `hh-rlhf/` | [Anthropic HH-RLHF](https://huggingface.co/datasets/Anthropic/hh-rlhf), helpful-base train | MIT |
| `helpsteer2/` | [NVIDIA HelpSteer2](https://huggingface.co/datasets/nvidia/HelpSteer2), train | CC-BY-4.0 |
| `fineweb-edu/` | [FineWeb-Edu](https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu), sample-10BT | ODC-BY-1.0 |
| `docci/` | [DOCCI](https://google.github.io/docci) photo descriptions | CC-BY-4.0 |
| `ami/` | [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/) meeting notes | CC-BY-4.0 |
| `wikinews/` | [English Wikinews](https://en.wikinews.org) | CC-BY-2.5 / CC-BY-4.0 |
| `gutenberg/` | [Project Gutenberg](https://www.gutenberg.org) | public domain in the USA |

Only the folders that hold rows exist.

## Counts (export of 2026-12-07, after the owner stopped the local Qwen job at 15:20)

| Folder | Rows |
| --- | ---: |
| `ami/` | 32 |
| `docci/` | 793 |
| `fineweb-edu/` | 68 |
| `gsm8k/` | 2,325 |
| `gutenberg/` | 838 |
| `helpsteer2/` | 1,582 |
| `hh-rlhf/` | 1,220 |
| `oasst2/` | 11,128 |
| `wikinews/` | 495 |
| `wildchat/` | 28,883 |
| all | 47,364 |

| Writer of the first circuit (`source`) | Rows |
| --- | ---: |
| qa-formaliser:deepseek-flash | 25,607 |
| qa-formaliser:qwen4-35b-a3b | 19,852 |

Units read: targeted DeepSeek 22,194, targeted Qwen 12,550 (the file as it stood at 12:36; its labelling continues, a new export takes the rest), new-source DeepSeek 7,400, new-source Qwen 9,600. Left out: 1 with no valid circuit, 132 evaluation texts (100 equals an evaluation text, 32 in the evaluation inventory). Texts already in another folder of `syntactic/`: 5,883 with the same circuit (no change), 12 got the unit's circuit as a further variant. Rows with a second engine's different circuit as `sop2`: 222; texts labelled alike by both engines: 35.
