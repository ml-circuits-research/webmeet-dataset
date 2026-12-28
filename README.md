# webmeet-dataset

Messages typed to an application and real user turns, each with circuits in the SOP Lang notation, for the readers of
[soplang-nlu](https://github.com/ml-circuits-research/soplang-nlu). Two layers: **syntax** (how the sentence is built:
the `syntax` schema) and **semantic goal** (what the user wants: the `semantic-goal` schema). One row is one message with
its circuits; a file holds at most 100 rows.

## The map: what is where

| Folder | What it holds |
| --- | --- |
| [`syntax/`](syntax/README.md) | The syntax layer: training messages, held-out messages, and the judges' verdicts |
| `syntax/train/<source>/` | **Training**: 1,319,790 messages. The four WebMeet tabs (`drawing`, `diagram`, `document`, `calendar`: 179,584 messages) and `general/` (public corpora, generated messages, real segments) |
| `syntax/eval/nlu/` | **Held out**: 16,263 messages of eight public corpora and 263 long texts; the official syntax benchmark draws from it |
| `syntax/eval/real-turns/` | **Held out**: the 957 real user turns the official syntax benchmark reads (1,600 until 2026-12-08; 643 went to training with their semantic-goal rows) |
| [`syntax/verdicts/`](syntax/verdicts/README.md) | The verdict cache: every syntax circuit a judge read, right or wrong (256 files, 581 MB) |
| `syntax/verdicts-provisional/` | How the provisional labels (`pick`) were chosen; the provenance files are local only (1.1 GB, git-ignored) |
| [`semantic-goal/`](semantic-goal/README.md) | The semantic-goal layer: training rows, the held-out pool, examples, verdicts |
| `semantic-goal/train/<source>/` | **Training**: 5,638 rows on 2026-12-07 (1,174 not judged yet: empty `accepted_by`), plus the 760 validated rows of the old eval pool (2026-12-08, column `origin` kept) |
| [`semantic-goal/eval/fresh/`](semantic-goal/eval/fresh/README.md) | **Held out**: 3,000 real user turns that never reached any of our data (2026-12-08): the pool of the official semantic-goal benchmark |
| `semantic-goal/eval/<source>/` | **Held out**: 174 open rows of the old pool (nothing validated yet); its 760 validated rows went to `train/` on 2026-12-08 |
| `semantic-goal/examples/` | 26 hand-written example rows, used in prompts and unit tests |
| [`semantic-goal/verdicts/`](semantic-goal/verdicts/README.md) | The verdict cache of the goal judges (16 files, 5.9 MB) |
| `semantic-goal/colab/` | A Colab notebook run by hand: 1,000 held-out turns annotated by the local model (goes to `legacy/` once imported) |
| [`syntactic-chunk/`](syntactic-chunk/README.md) | What **syntacticChunker** learned from: 297,202 written requests with the reading of each syntax reader, 88,494 of them with their names, and the answers of language models where the readers differ; 11,333 held out below `eval/` |
| [`corpus-annotations/`](corpus-annotations/README.md) | The human annotations of the public corpora (dialogue acts, intents, slots, references, coreference), mapped to our goal types, roles and references; for the semantic-goal hint heads (2026-12-08) |
| `corpus-annotations/train/<source>/` | **Training**: 1,070,647 annotated turns or sentences of 16 corpora (SMCalFlow, TreeDST, MultiWOZ, SGD, Taskmaster, TOPv2, PRESTO, CLINC150, NLU++, SNIPS, GUM, LitBank, GAP, WinoGrande, ...) |
| `corpus-annotations/eval/<source>/` | **Held out**: 43,527 rows of the sources' official test splits whose text is no training text anywhere |
| [`legacy/`](legacy/README.md) | Kept for history, not worked on: the semantic circuits of WebMeet, the old annotation folders, the clause-cut set, the old worker log |
| [`lexicon/`](lexicon/README.md) | The English word tables of the readers (grammar words, linking words, verb frames, irregular forms), curated here; soplang-nlu installs a generated copy beside its models |
| `tools/` | Checkers and import tools; `node tools/layers.mjs check` checks the whole layout |
| `imported/` | Local downloads and work files of the imports (3.6 GB); never in git |

## Train and eval: one rule

**A path with a folder named `eval` never reaches training.** Every folder of held-out data is called `eval`
(`syntax/eval/`, `semantic-goal/eval/`, `corpus-annotations/eval/`), and nothing held out lives anywhere else in the dataset.

**`legacy/` never reaches training either, as a whole.** A path with a folder named `legacy` is refused by the same
check (`notForTraining`, `trainingOnly`); `legacy/` is the only folder of that name. Its texts are not held out (the
WebMeet messages of `legacy/semantic/` are the same as those of `syntax/train/<tab>/`): only the folder is kept out.

| Where the rule is applied | How |
| --- | --- |
| soplang-nlu `lib/dataset-paths.mjs` | `isEvalPath`, `isLegacyPath`, `notForTraining`, `trainingOnly` (refuses an eval or legacy path), `heldOutTexts` (the eval folders plus the few evaluation sets kept in soplang-nlu's run folders, `SOP_NLU_RUNS`); every training and data-building script uses it. soplang-nlu `strategies/cutter/model.py` refuses the same paths in Python |
| `tools/eval-rule.mjs` | The same rule for the dataset's own tools (`isLegacyPath`, `notForTraining`, `legacyDirs`) |
| `node tools/layers.mjs check` | Fails when a held-out text is also a training text: `syntax/eval/nlu` against `syntax/train/` and `legacy/semantic/` (also up to case, spaces and punctuation), the real turns against `syntax/train/`, `semantic-goal/eval` inputs against `semantic-goal/train` inputs, `corpus-annotations/eval` inputs against every training text; it also fails on a new `eval` folder it does not check yet, and on a folder named `legacy` other than the top-level `legacy/` |

The scripts that name `legacy/` explicitly, as a reference source and never as training input:

| Script | Why it reads `legacy/` |
| --- | --- |
| `tools/layers.mjs` | The mirror check: `syntax/train/<tab>/` holds the messages of `legacy/semantic/` in the same order |
| `tools/spelling/apply.mjs` | A spelling fix is applied to a message in both layers, so the mirror holds |
| `tools/long-texts/select.mjs`, `tools/nlu-import/select.mjs`, `tools/real-turns/inventory.py` | Deduplication: a new held-out text must not be a text of `legacy/` either |
| `tools/native-coverage.mjs` | Coverage report of the old `nlu` readings (`legacy/annotations-nlu-v1/`) |
| soplang-nlu `tests/benchmark/syntax/round.mjs`, `batch-run.sh` | The conversion rounds of 2026-11: the next file of `legacy/semantic/` got its file in `syntax/train/` (the messages, not the semantic circuits) |
| soplang-nlu `tests/benchmark/syntax/bulk/route.mjs`, `tighten.mjs`, `fresh-check.mjs` | The rule-b labelling of `syntax/train/general/` (2026-11-29): its record is `legacy/annotations-syntax-v1/verified/` |
| soplang-nlu `tests/benchmark/syntax/sample.mjs` | Finds the message files of old commits, when they stood beside `semantic/` |
| soplang-nlu `tests/benchmark/native-references.mjs` | The frozen native references of the `nlu` period (`legacy/annotations-nlu-v1/readings.jsonl`), for the meaning-review tools |
| soplang-nlu `strategies/cutter/compare-rephrasing.mjs`, `build-dataset.mjs` | Agreement of the model-written cuts of `legacy/rephrasing/` with the circuit-derived cut; the builder that wrote that folder (cutter iterations 1-2). The cutter now trains on circuit-derived cuts |
| soplang-nlu `strategies/rvss/data/check-csv.mjs`, `build-sets.mjs` | A format check of the CSV files of both layers; a check that the folders are committed before a build (no data read) |
| Archived: soplang-nlu `strategies/z3/tools/compare-references.mjs`, `tests/archived/nlu-analysis/convert-nlu-run.mjs` | The `nlu` reference circuits (`legacy/annotations-syntax-v1/reference/`) |

The official benchmarks draw a fresh 10% of the held-out pools at every run (soplang-nlu
[`docs/validation/official-benchmark.md`](https://github.com/ml-circuits-research/soplang-nlu/blob/main/docs/validation/official-benchmark.md)).

## How judgments become labels

A **label** is a circuit in a CSV row: `sop` (and the variants `sop2`, `sop3`) in the syntax layer; `goal1` … `goalN`,
`typed`, `accepted_goals` in the semantic-goal layer. A **verdict** is one judge's decision on one circuit, kept in a
`verdicts/` folder. Verdicts are a cache: a circuit judged once is never sent to a judge again.

| Step | What happens |
| --- | --- |
| 1. A reader writes a circuit | The tools look it up in the verdict cache by text and core (what the circuit says, wire names set aside) |
| 2. Not judged yet | A judge reads it; the judgment is added to the cache (newest judgment counts) |
| 3. Accepted, different from the label | It becomes a variant of the row (`sop2`/`sop3`, "L10"), up to three readings per row |
| 4. Accepted, no label yet | It becomes the label (`sop`) |
| 5. Rejected | It stays only in the cache: a negative example, never judged again |
| 6. The text is held out | Its verdicts stay in the cache; the eval rows get variants, never training use |

`accepted_by` in a syntax row says how far the label can be trusted:

| Value | Meaning |
| --- | --- |
| `judge` | A judge (a language model with the judges' rules, or a person) read a reader's circuit and accepted it |
| `written` | A judge wrote the circuit, because no reader's circuit was acceptable |
| `codex` | Codex wrote the circuit and a second pass checked it (all of `syntax/eval/nlu`, part of `general/`) |
| `agreement` | Readers from different sources wrote the same circuit (in `general/`, with a verifier score above a checked threshold); no judge read it |
| `pick` | **Provisional** (only in `general/`): the circuit spaCy and rVSS agree on, else the one with the higher verifier score; about 88% acceptable on a judged sample of 300; train with a lower weight |
| `plausible` | One reader wrote it and nobody checked it yet |
| empty | No circuit yet |

## Rules of the dataset

| Rule | Why |
| --- | --- |
| A circuit formalises what the message says, not what would make sense | The readers learn the text, and sense is judged later |
| A message appears once in `syntax/train/` | No message weighs twice in training |
| Only corpora with permissive licences are imported | Each source folder's `SOURCE.md` or `ATTRIBUTION.md` names the licence |
| Labels live only in the CSV files; verdicts only in `verdicts/` | No second copy of a label to drift apart |
| Data is found by its text, never by file and row | Files are split and renumbered; the text stays |

## State (2026-12-07)

| Item | State |
| --- | --- |
| Layout | This map: one `train`/`eval` split per layer, verdict caches in git, no side folders |
| Syntax labels in `general/` (2026-11-30) | pick 564,050; judge 153,753; written 93,027; agreement 87,422; codex 47,394; plausible 623; the picks are judged, lowest verifier score first |
| Old eval pools to training (2026-12-08, owner) | The audit of 2026-12-08 found that most of the old semantic-goal eval pool had reached training indirectly; a fresh pool of never-seen texts replaced it (`semantic-goal/eval/fresh/`). The 760 old eval rows with a validated goal moved to `semantic-goal/train/<source>/`; their 643 real turns left `syntax/eval/real-turns/` and their 2,103 pieces with an accepted reading went to `syntax/train/general/real-turns-from-eval/` (soplang-nlu `tools/eval-to-train.mjs`). Copies of these texts in soplang-nlu's official run folders no longer keep them out: the text living in `train/` wins (soplang-nlu `lib/dataset-paths.mjs` `releasedTexts`), unless it is still in an eval folder here |
| Known leak | 1 message of `syntax/eval/nlu/massive` is also a training message (`layers.mjs check` reports it, with 178 repeated messages and 242 files of `general/` over 100 messages, all older than this layout) |

## Licence

MIT (see `LICENSE`) for this repository's own work; the imported corpora keep their licences, named in each source
folder.
