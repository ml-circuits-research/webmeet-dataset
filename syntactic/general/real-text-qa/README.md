# Real text formalised step by step, without a judge (real-text-qa)

Training labels for the syntax readers (brainVSS) on real, hard text: the real-text segments that
[../real-segments/](../real-segments/README.md) left out (judged with no circuit accepted, or never judged; mostly long
and hard ones), and later new pieces of real prose from permissive sources. Owner decisions (2026-12-05): hard real
text with small errors is more useful than easy text; **no judge filters these rows**; every circuit that passes the
schema check is kept, and what a stricter pipeline would have doubted is written in a column.

**This folder is written by code** (`tools/real-prose/export.mjs`) from the outputs kept locally in soplang-nlu
`.local-data/silver/`. Do not edit the CSV files by hand; a new export rewrites them.

## How a circuit was made

| Step | What happens |
| --- | --- |
| Texts | The segments of the real-segments pool (`imported/_work/real-segments-v1/pool/`, cut from real turns by the library cutter `readerInput(text, {segments: true})`) that have no accepted circuit in `../real-segments/` (`node tools/real-turns/route-segments.mjs leftover`). The same exclusions as real-segments apply: evaluation texts (webmeet-dataset `nlu/`, official benchmarks 2 and 3, public prompts, the v11 brainVSS dev and fresh-f lists), the real-segment dev set, texts labelled elsewhere in `syntactic/`. |
| Cut | A segment of more than 20 words is never formalised whole. The tiny cutter trained on circuit cuts (soplang-nlu `.local-data/cutter/from-circuits/ckpt`, "tiny-circ") cuts it into clause pieces (a piece is a clause; the joint is the marker or conjunction that opens it; each piece's attachment kept), and the pieces are merged back along their attachments up to 20 words (cut-then-read `mergePieces`, as `e2e.mjs --max=20`). soplang-nlu `strategies/cutter/cut-rows.mjs`. |
| Formalise | Each segment of at most 20 words, and each piece, is formalised by the question-answer formaliser (soplang-nlu `strategies/qa-formaliser/`): four narrow questions (clauses, noun phrases, coordination, ties) to ONE engine; code assembles the circuit. `strategies/qa-formaliser/label-rows.mjs`. |
| Engines | Local Qwen4-35B-A3B (llama.cpp, no thinking), DeepSeek Flash through Mistral Vibe (thinking low), GLM-5 through kiro-cli. They worked on disjoint shards of one list ordered by length (longest segments first). Kiro's other models were measured on the 30-row comparison of the qa-formaliser and were below local Qwen4; only GLM-5 was at its level. |
| Retry | A text with no valid circuit is formalised again by another engine before it is given up. |
| Join | The pieces' circuits are joined into the segment's circuit by soplang-nlu `strategies/cut-then-read/core.mjs` (`join`; a clause after the marker "to" or a bare infinitive after "help" is set back from imperative to nonfinite). `strategies/cutter/join-rows.mjs`. |
| Check | Every row's circuit passes `validateSyntax` for its text. Nothing else: no judge, no agreement between engines. |

## The rows

`<source>/NNNN.csv`: the segment rows. `<source>/pieces/NNNN.csv`: the clause pieces of the cut segments, each with its
own circuit (the piece text is the piece's words; a piece interrupted by another is its runs joined by a space). Both
have the columns `text, sop, source, accepted_by, checks`, 100 rows a file:

| Column | Value |
| --- | --- |
| `source` | the writer: `qa-formaliser:<engine>` (formalised whole) or `cut-then-read:<engine>[+<engine>]` (cut, its pieces formalised, joined) |
| `accepted_by` | `schema-valid`: the circuit passes `validateSyntax`; no judge read it |
| `checks` | what a stricter pipeline would have doubted, `; `-separated, empty when nothing: `problem <item>: <why>` (an item the formaliser left without a usable answer, which code settled: a word made a modifier of the nearest clause, a noun phrase a complement), `flag <question>: <items>` (a code check of `strategies/qa-formaliser/pipeline.mjs` flags the answer: "to" as an auxiliary or verb, a split quantity phrase, a multi-word linking word with different answers), `join: ...` (a piece with no usable attachment, a piece held as one fragment), with the piece id `P<k>` for a cut row |

**Expected quality.** The engines answer each question at about 90-97% per item (local Qwen4 on 30 judged rows: clauses
96.9%, noun phrases 93.5%, coordination 93.8%, ties 89.8%; soplang-nlu `eval-results/2026-12-05-qa-formaliser/`), so
a long text usually holds an error or two. These rows are meant as large, noisy, hard training data, not as gold.

[sources.jsonl](sources.jsonl) gives for every row its file and row, the SHA-256 of its text, the upstream ID
(`source_id`), the turn (file and row of `../real-turns-pending/`) and the segment's place in it, its origin, the piece's
parent segment (SHA-256) for a piece row, and the licence.

## Sources and licences

Left-out real segments (rows with `origin` "real-segments left out" in sources.jsonl): the sources of `../real-segments/`.
New real-text pieces (`origin` "new real-text piece"; drawn by `tools/real-prose/pieces.mjs`: English prose pieces of
6-40 words, `isProse` of soplang-nlu `tests/benchmark/syntax/official/prose-filter.mjs`, at most 3 per turn or paragraph,
every evaluation text and every text of `nlu/` and `syntactic/` held out by text, sentence, line and any shared run of 8
words, and by the hashed evaluation inventory of `tools/real-turns/inventory.py`; training sides of the sources only:
WildChat outside its evaluation hash bucket, oasst2 train split, GSM8K train split).

| Folder | Source | Licence |
| --- | --- | --- |
| `wildchat/` | [WildChat-1M](https://huggingface.co/datasets/allenai/WildChat-1M), Zhao et al., Allen Institute for AI (2024): first user turns and (new pieces) the first assistant answers, screened like `tools/real-turns/select.py` | [ODC-BY-1.0](wildchat/LICENSE) ([attribution](wildchat/ATTRIBUTION.md)) |
| `oasst2/` | [OpenAssistant oasst2](https://huggingface.co/datasets/OpenAssistant/oasst2), OpenAssistant contributors and Köpf et al. (2023): prompter and (new pieces) assistant messages | [Apache-2.0](oasst2/LICENSE) ([attribution](oasst2/ATTRIBUTION.md)) |
| `gsm8k/` | [GSM8K](https://huggingface.co/datasets/openai/gsm8k), OpenAI and Cobbe et al. (2021): train questions and (new pieces) answers, calculator notes removed | [MIT](gsm8k/LICENSE) ([attribution](gsm8k/ATTRIBUTION.md)) |
| `hh-rlhf/` | [Anthropic HH-RLHF](https://huggingface.co/datasets/Anthropic/hh-rlhf), helpful-base train, human and assistant turns | MIT (`hh-rlhf-MIT.txt`) |
| `helpsteer2/` | [NVIDIA HelpSteer2](https://huggingface.co/datasets/nvidia/HelpSteer2), train, first prompt turn and response | CC-BY-4.0 (`helpsteer2-CC-BY-4.0.txt`) |
| `fineweb-edu/` | [FineWeb-Edu](https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu), sample-10BT, 400 documents | ODC-BY-1.0 (`fineweb-edu-ODC-BY-1.0.txt`) |
| `docci/` | [DOCCI](https://google.github.io/docci), Onoe et al. (2024): photo descriptions | CC BY 4.0 (`SOURCE.md`) |
| `ami/` | [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/): meeting notes (abstract, decisions, problems, actions), no transcripts | CC BY 4.0 (`SOURCE.md`) |
| `wikinews/` | [English Wikinews](https://en.wikinews.org): news reports; attribution: Wikinews contributors | CC BY 2.5 / 4.0 (`SOURCE.md`) |
| `gutenberg/` | [Project Gutenberg](https://www.gutenberg.org): public-domain books, headers and licence text removed | public domain in the USA (`SOURCE.md`) |

Not used for their licences: Dolly-15k, Wikipedia, Simple English Wikipedia, Wikibooks (CC BY-SA), WikiHow
(non-commercial). Photo, meeting, article and chapter groups held out in `nlu/long-texts/` are left out whole.

Each row's text and circuit carry its source's licence. Changes: the text was cut into segments and pieces, and the
syntax annotation was added; the words are the source's.

## Counts (export of 2026-12-06)

| Rows | All | 1-10 words | 11-20 | 21-40 | 41+ |
| --- | ---: | ---: | ---: | ---: | ---: |
| docci, segments | 27 | 0 | 0 | 27 | 0 |
| docci, pieces | 33 | 7 | 18 | 8 | 0 |
| fineweb-edu, segments | 4 | 0 | 0 | 4 | 0 |
| fineweb-edu, pieces | 4 | 0 | 3 | 1 | 0 |
| gsm8k, segments | 6,872 | 2,204 | 3,406 | 1,260 | 2 |
| gsm8k, pieces | 2,784 | 1,252 | 1,489 | 43 | 0 |
| gutenberg, segments | 24 | 0 | 0 | 24 | 0 |
| gutenberg, pieces | 68 | 30 | 35 | 3 | 0 |
| helpsteer2, segments | 34 | 0 | 0 | 34 | 0 |
| helpsteer2, pieces | 61 | 17 | 35 | 9 | 0 |
| hh-rlhf, segments | 24 | 0 | 0 | 24 | 0 |
| hh-rlhf, pieces | 56 | 18 | 34 | 4 | 0 |
| oasst2, segments | 2,408 | 884 | 1,125 | 396 | 3 |
| oasst2, pieces | 930 | 419 | 488 | 23 | 0 |
| wikinews, segments | 15 | 0 | 0 | 15 | 0 |
| wikinews, pieces | 24 | 10 | 9 | 5 | 0 |
| wildchat, segments | 13,008 | 5,658 | 6,590 | 557 | 203 |
| wildchat, pieces | 2,279 | 1,015 | 1,044 | 193 | 27 |
| all segments | 22,416 | 8,746 | 11,121 | 2,341 | 208 |
| all pieces | 6,239 | 2,768 | 3,155 | 289 | 27 |

| Writer of the segment rows (`source`) | Rows |
| --- | ---: |
| qa-formaliser:deepseek-flash | 18,595 |
| cut-then-read:qwen4-35b-a3b | 1,468 |
| cut-then-read:deepseek-flash+qwen4-35b-a3b | 801 |
| cut-then-read:deepseek-flash | 780 |
| qa-formaliser:qwen4-35b-a3b | 571 |
| qa-formaliser:glm-5 | 200 |
| cut-then-read:glm-5 | 1 |

Segment rows with a non-empty `checks`: 2,693 of 22,416.
