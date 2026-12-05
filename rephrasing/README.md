# Rephrasing: clause cuts of real texts, for the cutter

Training data for soplang-nlu's **tiny cutter** (`strategies/cutter/`): a small model that cuts a text into short
clause pieces and says what each piece attaches to, so that a short-text reader (brainVSS, qa-formaliser) can read
the pieces and code can join their circuits (soplang-nlu `strategies/cut-then-read/`). Started 2026-12-05.

The labels are **written by language models and checked only by code**. They are imperfect on purpose: the first goal
is a cutter at the level of the local Qwen4 model; the data is to be improved later. Do not use them as gold.

## Files

| File | Rows | Contents |
| --- | ---: | --- |
| `train.jsonl` | 23,338 | Training rows |
| `dev.jsonl` | 3,055 | Model selection |
| `test.jsonl` | 2,916 | Measures (soplang-nlu `eval-results/2026-12-05-tiny-cutter/`) |

The split is by **source turn**: a hash of the source id (`source_id`) puts each turn in train (80%), dev (10%) or test
(10%), so no turn is in two splits. For short texts from `syntactic/` the group is the dataset file.

Rows by writer and kind of text (iteration 1, built 2026-12-05):

| Texts | Writer | Texts sent | Kept (passed the code check) |
| --- | --- | ---: | ---: |
| Long segments, 21-150 words, and some of 11-20 words | `qwen4-35b-a3b` | 2,700 | 2,347 |
| Long segments, 21-150 words, and some of 11-20 words | `deepseek-flash` | 4,500 | 4,434 |
| Long segments, 21-150 words | `deepseek-flash` | 3,500 | 3,435 |
| Short texts, 1-20 words | `qwen4-35b-a3b` | 20,000 | 19,093 |

A further 10,000 short texts written by `deepseek-flash` are being generated (iteration 2).

## Sources and licences

- **Long segments**: sentences, paragraphs and list items of real user turns in
  [`syntactic/general/real-segments/`](../syntactic/general/real-segments/README.md): WildChat-1M (ODC-BY 1.0),
  OpenAssistant oasst2 (Apache-2.0), GSM8K train (MIT). Each row keeps `source`, `source_id`, `turn`, `segment_row`
  (the row of real-segments) and `licence`.
- **Short texts**: training messages of [`syntactic/`](../syntactic/README.md) (the WebMeet tabs and the general
  training folders, the corpus brainVSS v11 was built from). `source` is the folder and `segment_row` the file and row;
  the licence of each folder is in its `SOURCE.md` / `README.md` (`licence` is null in the row).
- **Never used**: `nlu/` (held out), the official benchmark texts (soplang-nlu `eval-results/*official*`),
  `syntactic/general/long-texts/`, `real-turns-pending/`, and the 140 end-to-end test rows of soplang-nlu
  `eval-results/2026-12-05-qa-formaliser/` (`measure.jsonl`, `dev.jsonl`). The check is by normalised text (letters
  and digits, lower case): substring for long texts, whole text for short ones.

## Writers

| `writer` | Model | How |
| --- | --- | --- |
| `qwen4-35b-a3b` | Qwen4-35B-A3B, Q4_K_M, local llama.cpp server (soplang-nlu `tools/local-llm.sh`) | Thinking off. Long texts: 8 texts per call; short texts: 25 per call. The first 2,700 long texts were cut with the server's default temperature 1.0 and one slot, the rest with temperature 0.3 and four slots. |
| `deepseek-flash` | DeepSeek V4.1 Flash through Mistral Vibe (`vibe:deepseek-v4-1-flash-1017`) | Thinking low; 8 texts per call (25 for short texts); a failed call is retried at most twice. |

Both get the same two prompts of cut-then-read (`strategies/cut-then-read/core.mjs`, `cutPrompt` and `attachPrompt`,
with its worked examples on invented sentences). A text whose cut fails the code check is asked again alone, once; if
it still fails it is left out. Each text has one writer; the two writers were not compared or merged (owner decision:
two generators in parallel, no cross-checking). On 1,360 test texts cut by both writers they give the identical cut on
about 30% (soplang-nlu `eval-results/2026-12-05-tiny-cutter/README.md`): the cut is a matter of style as much as of
grammar, which is why each row says who wrote it.

## Format (one JSON object per line)

| Field | Meaning |
| --- | --- |
| `id` | Pool id (`t…`, `d…`, `e…` long texts; `s…` short texts) |
| `text` | The original text, unchanged |
| `words` | The words, numbered from 1 in the fields below (soplang-nlu `lib/syntax.mjs` `wordsOf`: punctuation is no word) |
| `spans` | `[start, end]` character offsets of each word in `text` |
| `pieces` | The cut: `{id: "P1", kind, joint: [word numbers], words: [word numbers], text, standalone, standalone_marked, edits}` |
| `joints` | The linking words that open a piece and are in no piece: `{piece, words, text}` (also inside each piece) |
| `attachments` | `{P<n>: word number \| "none"}`: the word of another piece a piece attaches to |
| `writer` | `qwen4-35b-a3b` or `deepseek-flash` |
| `source`, `source_id`, `turn`, `segment_row`, `licence`, `bucket` | Origin, split group, length bucket (1-10, 11-20, 21-40, 41+ words) |

**Pieces.** `kind` is `main` (sentence, main clause, heading, list item, greeting), `sub` (finite subordinate clause or
question-word clause), `rel` (relative clause), `nonfinite` (to-infinitive, participle, gerund after a preposition),
`paren` (a part in brackets or dashes) or `literal` (code, formula, table: kept whole). Every word is in exactly one
piece or one joint. A piece interrupted by another piece keeps the words on both sides (`words: [1, 2, 8, 9]`); the
words in the gap belong to pieces wholly inside it. `text` is the piece as a reader gets it: its runs of the original
text joined by a space.

**Attachments.** Every `sub`, `rel`, `nonfinite` and `paren` piece, and every `main` piece with a joint, has one: the
head noun of a relative clause, the verb a subordinate or nonfinite clause depends on, the word a parenthetical
explains, the verb of the earlier clause that an "and"/"but" piece joins (`none` when there is none).

**Standalone form** (owner request "modelPara", where present; null otherwise). The piece made into a normal sentence
with few marked edits copied from the text: `{words}` inserted ("{the supplies} were procured"), `[word -> words]` a
pronoun or reference word replaced by its referent ("[it -> the old printer] was slow"). `standalone` is the plain
reader text, `standalone_marked` the marked form, `edits` the edit list over the text's word numbers:
`{op: "insert", before: k | null, words, copy: [i, j] | null}` and `{op: "replace", word: k, words, copy}`, where `copy`
is the span of the text the added words repeat. Code checks that undoing the edits gives exactly the piece's words.
In this build, forms are present for the short Qwen4 texts only: 1,202 of 19,604 pieces have an edit (the writers
answer "same" for most pieces); the forms of the long texts and of the DeepSeek texts were still being written. A spot
check on 31 edited pieces of long texts found 14 edits that change the meaning (wrong referent, words added that the text does not support); treat them as drafts.

## How to rebuild

From soplang-nlu (local caches under `.local-data/cutter/`, not in git):

```sh
node strategies/cutter/pool.mjs .local-data/cutter/pool.jsonl                     # long texts (and pool-d, pool-d2 with --skip, --prefix)
node strategies/cutter/short-pool.mjs .local-data/cutter/pool-s.jsonl --n=30000    # short texts
node strategies/cutter/write.mjs <pool> .local-data/cutter/gen --model=... --name=... # a writer's cuts and attachments
node strategies/cutter/standalone.mjs <pool> .local-data/cutter/gen --name=...     # standalone forms
node strategies/cutter/build-dataset.mjs ../webmeet-dataset/rephrasing .local-data/cutter/gen <pool>:<name>:<writer> ...
```
