# syntactic-chunk

Labels for `syntacticChunker` (`soplang-nlu/strategies/syntactic-chunk/model.py`), the small model that writes `syntactic-chunk` wires straight from the words of a message. The tables hold the readings of the syntax readers, the name spans that carry readings from plain-name wordings back to our messages, and the answers of language models on disagreements.

The labels per message are not stored in git; `soplang-nlu/strategies/syntactic-chunk/store.mjs labels` and `model-data.mjs tables` build them from these tables. What `list.mjs` and `chunk-names.py` keep out of training stands below `eval/`; all else stands below `train/`.

## Tables

Every file is gzip-compressed CSV, at most 10,000 rows per file in `readings/` and `names/`, and one file per round in `train/settled/`.

| Folder | Files | Rows |
| --- | ---: | ---: |
| `train/readings/` | 30 | 297,202 |
| `train/names/` | 9 | 88,494 |
| `train/settled/` | 7 | 67,121 |
| `eval/readings/` | 2 | 11,333 |
| `eval/names/` | 1 | 9,231 |

Columns of each table:

| Table | Columns |
| --- | --- |
| `readings/` | `text`, `spacy`, `rvss`, `starts`, `copies` |
| `names/` | `text`, `wording`, `names`, `starts`, `copies` |
| `settled/` | `text`, `brainvss`, and one column per language model asked in that round |

Rebuilding from these tables with `store.mjs labels` yields 309,784 training messages (163,208 settled whole, 115,707 with request boundaries) and 12,189 held-out messages (5,123 settled whole, 11,870 with request boundaries). With `model-data.mjs tables`, five training messages over 160 words are dropped, leaving 309,779 training messages (5,055,335 words) and 12,189 held-out messages (172,385 words).

## Sources of the messages

The messages are 322,838 distinct written requests (310,938 training, 11,900 held out) compiled from our written batches of `sop-llm-dataset`.

- **With names:** `wireVM-webmeet/tools/simulation/starts162/chunk-names.py` matched 128,443 requests against `starts162` templates. The 97,725 requests that contain at least one name (88,494 training, 9,231 held out) were reduced to 83,422 distinct wordings with plain single-word names (75,653 training, 7,769 held out). Readers read each plain wording once, and `names/` carries the vote back to every message with its own names.
- **Without names:** the remaining 225,113 requests (`not-named.json`, including 30,718 matched requests with empty `names`) were read directly as written.
- **Request boundaries (`starts`):** taken from the writer's piece divisions in `chunk-names.py` (since 28 December, 00:53, a standalone courtesy or remark sentence is its own act).
- **Held-out check:** all 12 messages matching `nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl` (lowercased without punctuation) stand under `eval/`, and one message of four words or more under `train/`, an everyday question of five words, also stands in a file of `nlu-demo/benchmarks/webmeet/cases/` (`context/kept162/before-round14.jsonl.gz`; its rows are in `readings/009` and `settled/round-6`). The three fits have seen its syntax; it is to be held out from the next one. Not in git: the program that gathered the 322,838 requests out of the batches of `sop-llm-dataset`, so the list itself can only be checked and not made again.

## Who labelled what

Three syntax readers read the messages: spaCy and rVSS read every message; brainVSS read messages on which spaCy and rVSS disagreed (recorded in `train/settled/` for the messages asked in rounds 1 to 6 and 8).

| Reader | Plain wordings (of 83,422) | Direct messages (of 322,838) |
| --- | ---: | ---: |
| spaCy | 83,410 | 322,593 |
| rVSS | 83,168 | 279,119 |
| brainVSS | 45,029 | 4,485 |

Language models were asked on training disagreements through `settle.mjs` and `pworker` (rounds 1 to 5 on plain wordings, rounds 6 and 8 on direct messages):

| Round | Rows (brainVSS) | Language models and answers |
| --- | ---: | --- |
| `round-1` | 1,786 (1,785) | `agy-hydrogen` 1,784; `codex-terra` 1,678 |
| `round-2` | 5,367 (5,353) | `agy-file-hydrogen` 5,357; `codex-terra` 4,997 |
| `round-3` | 5,339 (5,331) | `agy-file-hydrogen` 5,339 |
| `round-4` | 16,652 (16,623) | `codex-terra` 16,535; `agy-file-helium` 2,385 |
| `round-5` | 16,917 (14,284) | `agy-file-hydrogen` 16,917; `agy-file-carbon` 145 |
| `round-6` | 16,281 (4,099) | `agy-file-hydrogen` 16,281 |
| `round-8` | 4,779 (0) | `agy-file-hydrogen` 4,779 |

## Rule of the vote and what was measured

In `vote.mjs`, each key of each word (`kind`, `first`, `verb`, `role`, `marker`, `negated`, `form`) is voted on separately:

- A key is settled when all readers that read the message (at least two) give the same value.
- When readers split, a value given by at least two readers is settled only if at least one language model was asked and every language model asked confirms that value.
- Otherwise the key stays open (`-1` in training rows) and teaches nothing while the other keys and words keep their labels.

Measured on 196 messages with a judged label (`vote.mjs`, `calibrate.mjs`):

| Case | Right |
| --- | ---: |
| All readers agree | 99.6% |
| Readers split, no language model | 66% to 83% |
| Two readers confirmed by one model (Carbon, Hydrogen, Codex terra) | 83% |
| Two readers confirmed by Helium | 78% |
| Two readers confirmed by two models | 86% |

## What is not finished

- **brainVSS:** stopped at 45,029 of 47,869 non-held plain-wording disagreements (43,376 stored across `round-1` to `round-5`; 4,485 of 112,340 on direct messages, 4,099 stored in `round-6`). Readings for messages outside those rounds are not written by `store.mjs round`.
- **Unasked rounds:** rounds 7 and 9 were packed but not sent; later answers in `rounds/4/answers-codex-terra.jsonl` and `rounds/8/answers-agy-file-hydrogen.jsonl` arrived after the third fit's `settled-*.jsonl` were made and are not included here.
- **Unread circuits of `syntax/train`:** `model-data.mjs circuits` leaves out `general/real-text-qa/`, `general/real-text-units/`, `long-texts/`, and `real-turns-pending/` (85,392 unread rows reported; 90,836 rows with circuits in those folders today) until readers vote on them.

## Fits that learned from these tables

All three fits trained `syntacticChunker` (9,463,319 parameters, 19.2 MB checkpoint, initialised from `syntactic-segmenter/f0`, 4 passes, seed 1) on two packs: `circuits.npz` from `webmeet-dataset/syntax/train` (1,101,673 messages, 11,602,126 words: `general` 1,012,099; `diagram` 42,665; `drawing` 39,705; `document` 5,966; `calendar` 1,238; all keys except `request`) and a pack built from these tables.

| Fit | Written pack | Held-out whole / drawings right |
| --- | --- | --- |
| First (`gpu-94bd6551596f`) | 88,235 messages (plain wordings only, spaCy + rVSS) | 53.1% (near 51.05%) / 94.2% |
| Second (`gpu-9a8297371b65`) | 309,779 messages (plain + direct, rounds 1–6, 8) | 76.8% (near 73.7%) / 94.3% |
| Third (`gpu-9c6c43352abf`) | 309,779 messages (updated `starts`, later brainVSS) | 79.0% (near 75.7%) / 94.3% |

On 8,625 held-out messages, the third fit divides requests exactly as their writers did in 78.5% of messages (the page cutter: 61.6%). Because brainVSS kept writing to `plain/` after the third fit packed `written-third.npz`, rebuilding from these tables matches all 309,779 training texts and 12,189 held-out texts, is 100% identical on `eval/`, and changes 92,720 of 45,498,015 training word-key labels (90,551 open to settled, 2,169 settled to open, 0 changed settled values) across 13,230 messages in `round-4` and `round-5`.
