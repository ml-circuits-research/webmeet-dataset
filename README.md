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
| `syntax/eval/real-turns/` | **Held out**: the 1,600 real user turns the official syntax benchmark reads whole |
| [`syntax/verdicts/`](syntax/verdicts/README.md) | The verdict cache: every syntax circuit a judge read, right or wrong (256 files, 581 MB) |
| `syntax/verdicts-provisional/` | How the provisional labels (`pick`) were chosen; the provenance files are local only (1.1 GB, git-ignored) |
| [`semantic-goal/`](semantic-goal/README.md) | The semantic-goal layer: training rows, the held-out pool, examples, verdicts |
| `semantic-goal/train/<source>/` | **Training**: 5,638 rows; 1,174 of them are not judged yet (empty `accepted_by`) |
| `semantic-goal/eval/<source>/` | **Held out**: one pool of 484 rows; the column `origin` says where each row came from |
| `semantic-goal/examples/` | 26 hand-written example rows, used in prompts and unit tests |
| [`semantic-goal/verdicts/`](semantic-goal/verdicts/README.md) | The verdict cache of the goal judges (16 files, 5.9 MB) |
| `semantic-goal/colab/` | A Colab notebook run by hand: 1,000 held-out turns annotated by the local model (goes to `legacy/` once imported) |
| [`legacy/`](legacy/README.md) | Kept for history, not worked on: the semantic circuits of WebMeet, the old annotation folders, the clause-cut set, the old worker log |
| `tools/` | Checkers and import tools; `node tools/layers.mjs check` checks the whole layout |
| `imported/` | Local downloads and work files of the imports (3.6 GB); never in git |

## Train and eval: one rule

**A path with a folder named `eval` never reaches training.** Every folder of held-out data is called `eval`
(`syntax/eval/`, `semantic-goal/eval/`), and nothing held out lives anywhere else in the dataset.

| Where the rule is applied | How |
| --- | --- |
| soplang-nlu `lib/dataset-paths.mjs` | `isEvalPath`, `trainingOnly` (refuses an eval path), `heldOutTexts` (the eval folders plus the few evaluation sets kept in soplang-nlu `eval-results/`); every training and data-building script uses it |
| `tools/eval-rule.mjs` | The same rule for the dataset's own tools |
| `node tools/layers.mjs check` | Fails when a held-out text is also a training text: `syntax/eval/nlu` against `syntax/train/` and `legacy/semantic/` (also up to case, spaces and punctuation), the real turns against `syntax/train/`, `semantic-goal/eval` inputs against `semantic-goal/train` inputs; it also fails on a new `eval` folder it does not check yet |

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
| Known leak | 1 message of `syntax/eval/nlu/massive` is also a training message (`layers.mjs check` reports it, with 178 repeated messages and 242 files of `general/` over 100 messages, all older than this layout) |

## Licence

MIT (see `LICENSE`) for this repository's own work; the imported corpora keep their licences, named in each source
folder.
