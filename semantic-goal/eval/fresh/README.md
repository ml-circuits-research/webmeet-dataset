# Fresh evaluation pool of the semantic-goal layer (evaluation only)

3,000 real user turns written to chat assistants that **never reached any of our data**: no training set, no
evaluation set, no verdict, no download we used before. Built on 2026-12-08 because the older pool (`../<source>/` and
the real turns of `../../../syntax/eval/real-turns/`) had reached training indirectly (soplang-nlu
`docs/semantic-goal/README.md`, "Fresh evaluation pool": the audit). **Evaluation only**: the path has a folder named
`eval`, so every training and data-building script refuses or skips it (`../../../README.md`, "Train and eval: one
rule").

| What | Where |
| --- | --- |
| The rows | `<source>/NNNN.csv`, at most 100 rows a file; columns `context`, `input`, `source_id`, `origin` (`fresh-1`), and the columns the official runs fill: `converted`, `typed`, `typed_note`, `accepted_goals` |
| Licences | `<source>/ATTRIBUTION.md` and `LICENSE` |
| The counts of the build | `build.json` |
| Who reads it | soplang-nlu `tests/benchmark/semantic-goal/run-official.mjs` (`--pool fresh`, the default): a random 10% at every run; accepted goals are published into `accepted_goals` of these rows (still evaluation only) |
| How it was built | soplang-nlu `tests/benchmark/semantic-goal/fresh-pool.mjs`, after this dataset's `tools/fresh-eval/extract.py` and `tools/fresh-eval/neardup.py` (downloads in `imported/_downloads/`, local only) |

## The sources

| Folder | Source | Licence | Rows |
| --- | --- | --- | ---: |
| `wildchat-4.8m/` | WildChat-4.8M (Allen Institute for AI), two shards of 2025 conversations, after the end of WildChat-1M | ODC-BY 1.0 | 1,400 |
| `arena-140k/` | Arena Human Preference 140k (LMArena, 2025), one shard; user prompts only | CC-BY-4.0 (user prompts) | 900 |
| `hh-rlhf-test/` | Anthropic HH-RLHF, the test files of the helpfulness data (only helpful-base train was used before) | MIT | 700 |

| Kind of row | Rows | What it is |
| --- | ---: | --- |
| with context | 700 | a later user turn; the earlier user turns of the same conversation are the context (messages separated by an empty line) |
| long | 602 | no context, 100 words or more (at most 400) |
| short | 1,698 | the rest (3 to 99 words) |

## How the rows were chosen

| Step | Left out (of 23,519 candidates: one user turn per conversation, 3-400 words, context at most 600 words) |
| --- | --- |
| The same text as any text of our data, after normalisation (lower case, every run of non-letters one space) | 2,436 (most of them HH-RLHF first turns repeated in helpful-base train) |
| A near-duplicate of any text of our data: word 3-gram Jaccard 0.6 or more | 388 |
| Half or more of its sentences (5 words or more) found in our data | 1,147 |
| A credential or contact details (soplang-nlu `sample.mjs` `unsafe`) | 1,224 |
| Not prose: code, tables, markup, another script (soplang-nlu `prose-filter.mjs`; input or any context message) | 3,148 |
| Not English: fewer than 15% English function words | 871 |
| A pasted transcript (a line starting with `User:`, `Assistant:`, `Human:`, `System:`, `AI:`) | 634 |
| A near-duplicate of another candidate (the first in a seeded order kept) | 2,030 |

"Our data" for the comparison: every layer of this dataset (train, eval, verdicts, legacy, lexicon), the raw downloads
and import work files of `imported/`, the 14 shards of WildChat-1M (every turn), the qa-pipeline downloads of
soplang-nlu (HH-RLHF helpful-base train, HelpSteer2, FineWeb-Edu), the training and dev texts of every brainVSS record
build, the pretraining corpus of syntacticSegmenter, the rest of soplang-nlu's local data and its run folders (about
104 million strings). Of the 11,641 candidates left, 3,000 were drawn by source and kind (quotas in `fresh-pool.mjs`),
in a seeded SHA-256 order of the source ids.

The texts are the users' own, with their typos and their topics: WildChat users write casually and sometimes about
fiction with mature themes; the sources' own filters (WildChat: not toxic, not redacted) are kept.

**The gold set (2026-12-08).** 300 of these rows (150 short, 75 long, 75 with context; only rows no official run had
drawn) left this folder for `../gold/rows.csv`, the fixed gold set of the semantic-goal layer: 2,700 rows remain here
for the 10% draws. soplang-nlu `run-official.mjs` also skips any gold text explicitly.
