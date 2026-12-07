# Real segments labelled by the qa-formaliser pipeline (pilot, 2026-12-05)

Syntax labels for pieces of text from three new permissive sources. The circuits were written by the soplang-nlu
qa-formaliser label pipeline (`strategies/qa-formaliser/pipeline.mjs`, commit `c5542fe`): three cheap models answer
four narrow questions about each piece (clauses, noun phrases, coordination, ties) and code assembles the circuit.
Results and method: soplang-nlu `eval-results/2026-12-05-qa-pipeline/README.md`.

Rows: `text, sop, source, accepted_by` as in the other folders of `real-segments/`. `source` names the writer,
`qa-formaliser-c5542fe`.

| accepted_by | What it means | Rows |
| --- | --- | ---: |
| `unanimous-3` | Gemini 4 Hydrogen low (agy), DeepSeek Flash (Vibe) and the local Qwen4-35B-A3B gave the same answer on every item of all four questions, and no code check flagged an answer | 57 |

Only the unanimous rows of the pilot are here. A strict blind judge (Claude Opus) accepted 30 of 30 sampled
unanimous circuits. The repaired circuits (the engines disagreed and two of three agreed on a repair question) were
accepted on 27 of 30 and are not added: below the 95% bar. The unanimous rows are mostly short pieces (31 of 1-10
words, 25 of 11-20, 1 of 21-40).

## Sources and licences

| Source | Licence | Rows |
| --- | --- | ---: |
| [Anthropic HH-RLHF](https://huggingface.co/datasets/Anthropic/hh-rlhf), helpful-base train, human turns (revision `09be8c5`) | MIT ([text](licences/hh-rlhf-MIT.txt)) | 25 |
| [NVIDIA HelpSteer2](https://huggingface.co/datasets/nvidia/HelpSteer2), train, first user turn of each prompt (revision `990b271`) | CC-BY-4.0 ([notice](licences/helpsteer2-CC-BY-4.0.txt)) | 15 |
| [FineWeb-Edu](https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu), sample-10BT, 400 documents read through the datasets-server rows API | ODC-BY-1.0 ([text](licences/fineweb-edu-ODC-BY-1.0.txt)) | 17 |

Each row's text and circuit carry its source's licence. [sources.jsonl](sources.jsonl) gives for every row its file
and row, the SHA-256 of its text, the upstream ID (`source_id`), the place of the piece in the turn or document
(`segment`, from 0), the licence and `accepted_by`. Changes: each turn or document was cut into pieces with the
library cutter (`readerInput(text, {segments: true})` of soplang-nlu `lib/syntax.mjs`) and the syntax annotation was
added; the words are the source's.

## How the pieces were chosen

`tools/real-turns/new-sources.mjs` read the pinned downloads (kept outside the repositories), cut them, screened out
pieces with links, e-mail addresses or phone numbers and pieces that are not English letters, and dropped every piece
that equals an evaluation or benchmark text, sentence or line, or shares a run of 8 words with one: webmeet-dataset
`syntax/eval/nlu/` and `syntax/train/`, soplang-nlu `tests/benchmark/`, `eval-results/2026-11-30-official-1`,
`2026-12-04-official-2`, `2026-12-04-official-3`, `2026-12-03-public-prompts`, `2026-12-04-real-segments-dev` and the
v11 brainVSS dev and fresh-f lists (3,148 pieces equal and 792 near copies left out). The 500-piece pilot is
stratified by source and length (75 / 126 / 174 / 125 pieces of 1-10 / 11-20 / 21-40 / 41+ words, at most 2 per turn).

Append more rows with `node tools/real-turns/export-qa-pipeline.mjs <pipeline-*.jsonl> --written-by
qa-formaliser-<commit> --engines <n>`; rows already here are kept in their order.
