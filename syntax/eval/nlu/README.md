# nlu: held-out messages (never trained on)

This folder holds about 16,000 English messages from public corpora with permissive licences. They are a **held-out
test set**. Decided by the owner on 2026-11-29.

## The rule

| Rule | What it means |
| --- | --- |
| Never trained on | No formalizer, model or rule set is trained, tuned or fitted on these messages or on their circuits. No training tool reads this folder: they read `syntax/train/` (and `legacy/`) by name, never the root of the dataset. |
| Formalized by Codex only | The circuits here are written by Codex and checked by a second Codex pass (`soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs`, then `judge-batch.mjs --mode full`). spaCy, rVSS and the other formalizers never write labels here, so a test of them on this folder is a test on messages they have not seen. |
| Not in the training layers | No message of this folder is in `syntax/train/` or `legacy/`, also up to case, spaces and punctuation. `node tools/layers.mjs check` checks it. Corpora that share text with a source here are never imported for training (SLURP and HWU64, because of MASSIVE). |
| Split by dialogue | Where a source has dialogues, a dialogue is either here or in training, never in both. |

## Layout

Same files as `syntax/train/general/`: `syntax/eval/nlu/<source>/NNNN.csv`, at most 100 messages per file, columns
`text,sop,source,accepted_by`. Each folder has a `SOURCE.md` with the licence, the URL, the citation and what was
taken. Before labelling, `sop` is empty and `source` names the corpus. A labelled row has `source` "codex" and
`accepted_by` "codex".

| Folder | Messages | From |
| --- | ---: | --- |
| `massive/` | 4,000 | MASSIVE en-US, test and dev splits (CC BY 4.0) |
| `presto/` | 3,000 | PRESTO English test split, last user turn, 600 with corrections or disfluencies (CC BY 4.0) |
| `smcalflow/` | 2,500 | SMCalFlow 1.0 validation dialogues (CC BY-SA 4.0) |
| `mtop/` | 2,000 | MTOP English test split (CC BY-SA 4.0) |
| `magicbrush/` | 1,500 | MagicBrush edit instructions, test and dev, then train (CC BY 4.0) |
| `banking77/` | 1,500 | Banking77 test split (CC BY 4.0) |
| `nvbench/` | 1,000 | nvBench chart requests, one phrasing per chart (MIT) |
| `taskmaster-1/` | 500 | Taskmaster-1 self-dialogs, user turns of at least 5 words (CC BY 4.0) |
| `long-texts/` | 263 | 100 long texts (95 paragraphs of 40-400 words and 5 documents of 1,000-3,000 words) of nine permissive corpora, chosen for diversity; see `long-texts/README.md` |

## How the messages were chosen

`tools/nlu-import/extract.py` reads the downloaded data files (never their code) and `tools/nlu-import/select.mjs
heldout` chooses the messages. No language model is involved.

1. Rows come from the sources' test and dev splits first.
2. They are sampled evenly across the domains or intents of each source.
3. A message must stand alone. Left out:
   - messages of fewer than 3 words or more than 300 characters;
   - replies that start with an answer word ("yes", "no", "okay", "thanks", "sounds good");
   - follow-ups ("how about 7:30 then?");
   - references to an earlier choice ("the second one", "instead").
4. Duplicates are removed, also up to case, spaces and punctuation, and so is any message already in `syntax/train/` or
   `legacy/`.
5. A message the symbolic-spell checker would change is left out, as in the training imports: the examples are
   spelled correctly. The left-out messages and the checker's proposals are listed in
   `tools/spelling/2026-11-29-import-candidates.jsonl`, to be verified before any pair goes to symbolic-spell. A
   change that touches only a hesitation word ("um", "uh") is not a typo. Candidates whose `source` is a held-out corpus (MASSIVE, PRESTO test, SMCalFlow validation, MTOP, MagicBrush, Banking77, nvBench, Taskmaster-1) must never be added to `syntax/train/`, also after their spelling is corrected.

The downloads stay out of the repository, in `imported/_downloads/<source>/`.

## Labels (2026-11-29)

| Count | What |
| ---: | --- |
| 15,987 | messages for which Codex (`gpt-6.2-sol`) wrote a circuit that passes the checker |
| 15,767 | of those accepted by the self-check (a second Codex pass, `judge-batch.mjs --mode full`) |
| 216 | of those rejected and replaced by the judge's correction |
| 15,983 | labels in total |
| 17 | messages with no label yet |

The self-check is the same model judging its own circuits, so it is not an independent measure of quality. The
details are in `soplang-nlu/eval-results/2026-11-29-nlu-codex/`.
