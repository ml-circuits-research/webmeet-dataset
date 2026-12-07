# Spelling corrections

On 2026-11-28 the owner decided that the messages of this dataset must be spelled correctly. A misspelled word is corrected in the data, in both layers (`semantic/` and `syntax/train/`). Each (misspelled message, corrected message) pair also goes to the dataset of the spell checker `symbolic-spell`.

Only words that do not exist are corrected:

- misspellings;
- swapped, missing or doubled letters;
- wrong spaces ("av atar" -> "avatar").

Grammar mistakes stay. These are not typos:

- names and labels;
- codes and units;
- deliberate abbreviations and informal spellings (pls, thx, da);
- hesitation words (um, er);
- quoted text that the user wants written exactly;
- words of other languages.

Phase 1 found and checked the corrections. Phase 2 applied the verified ones on 2026-11-28 (see [Applied](#applied-2026-11-28)). The unverified rows are not applied.

## Results (2026-11-28)

| Count | What |
| --- | --- |
| 183,497 | unique message texts in `semantic/` |
| 14,218 | candidates: messages that the spell checker would change |
| 757 | rejected by rule: the only change was a hesitation word (um -> umm) |
| 6,499 | checked by the language model before its budget ran out |
| 5,936 | of those hold at least one confirmed misspelling |
| 433 | of those are false alarms (the model found no typo) |
| 130 | of those hold only real-word errors (ad -> add), kept apart |
| 6,962 | **not checked yet** (`2026-11-28-unverified.jsonl`) |

The 5,936 confirmed corrections split into two files:

| File | Rows | What |
| --- | --- | --- |
| `2026-11-28-corrections.jsonl` | 2,121 | ready to apply: the corrected text is not yet a message of the dataset |
| `2026-11-28-collisions.jsonl` | 3,815 | the corrected text **is already another message**, so the row is a typo copy of that message. Applying it would break the rule that every message text is unique. The owner decides: delete the typo copy, or keep it as it is. |

Of the 2,121 rows to apply, 74 change where words begin and end (split, merge or moved space), and 1,296 distinct word pairs are corrected. The most frequent are pleese -> please (66), nede -> need (48), teh -> the (39) and darw -> draw (35).

### False alarms (433 rows)

The model rejected these rows; the kind is guessed from the word the checker changed.

| Rows | Kind |
| --- | --- |
| 182 | rare or foreign word, a grammar form ("womans", "participations"), a name written in lower case |
| 129 | short word or abbreviation ("ur", "gcd", "sms", "da") |
| 74 | real word changed to another ("ad spend" -> "and spend", "persons" -> "people") |
| 41 | quoted text (a title in quotes) |
| 5 | hesitation word |
| 2 | name or label ("Merch" -> "March") |

### Real-word errors (171 rows, `2026-11-28-real-word.jsonl`)

Here the wrong word exists in English, so by the owner's rule it is not a misspelling. In context it is clearly a typo ("ad a diamond" -> "add a diamond", "join the tow flows" -> "two"). On 2026-11-28 the owner decided to correct them, and to keep the odd sentence in `syntax/train/general/real-word-variants/` (see [Applied](#applied-2026-11-28)).

Its `old` is the text after `corrections.jsonl`, so `apply.mjs --file 2026-11-28-real-word.jsonl` can be run after the first file.

"A real word" means a lower-case entry of the SCOWL dictionary that symbolic-spell uses. Capitalised entries are names, so "ned" and "ito" are not real words here.

### Not checked yet (6,962 rows)

The kind of each row is guessed from the checker's proposal alone:

| Rows | Kind |
| --- | --- |
| 3,925 | the proposal is already another message (a typo copy, almost surely a real typo) |
| 2,659 | a word that does not exist, corrected to a word |
| 266 | a space change or real-word change (split, merge, moved space) |
| 99 | a real word changed (probably a false alarm) |
| 13 | touches a capitalised word (a name or label?) |

### Typos the checker misses

The model read a random 2,000 of the 169,279 messages that the checker leaves unchanged (`2026-11-28-sample-answers.jsonl`). It found:

- **6 messages with a misspelling (0.30%)**: urgenty, orllout, ca-teye, rexosition, reatyle, ungripped;
- 4 messages with a real-word error (larder -> larger, lie -> line, won -> one, let -> left).

Over the whole set this is about 500 missed misspellings (95% range about 190 to 1,100) plus about 340 real-word errors. These are not corrected yet.

## Method

1. **Find.** `verify/detect.mjs` runs symbolic-spell over every message text, found by text and never by file or row. It uses the strategy `trained-model`, the most exact on `webmeet-utterances` in its README (100%). A message whose `cleanText` differs becomes a candidate (`2026-11-28-candidates.jsonl`).
2. **Check.** `verify/verify.mjs` hands the model files of at most 300 rows, each with the original text and the checker's proposal. The model is Mistral Large 4, through the `vibe` CLI in headless mode, with at most 4 jobs at once. For every row the model writes the original with only its spelling fixed, or "no typo" (`verify/prompt-candidates.txt`). The model can overrule the checker: "add a moument" becomes "monument", not "moment". Its answers are in `2026-11-28-model-answers.jsonl`. The miss sample used `verify/prompt-sample.txt`.
3. **Build.** `verify/build.mjs` compares each answer with the original word by word. It keeps only pairs that fix a misspelling. It drops a pair that only changes case, that adds or removes a word (grammar), or that touches a hesitation word or a deliberate informal spelling (da, ya, pls). It sorts the rest into the files above.

The model is not perfect. A few kept corrections are wrong: "imporvet hhelayout" became "import the layout" instead of "improve the layout", and "birdina" became "bird in a". 21 rows hold a pair with more than two edits ("depresa" -> "dress", "thgir" -> "right"); they are worth a look before applying.

To check the rest when a model budget is available again: run `node tools/spelling/verify/verify.mjs`, then `node tools/spelling/verify/build.mjs`. `verify.mjs` reads the unverified file and appends to the answers file; `build.mjs` rewrites every output file.

## Applying (phase 2)

```sh
node tools/spelling/apply.mjs                 # corrections.jsonl into semantic/ and syntax/train/, then layers.mjs check
node tools/spelling/apply.mjs --file tools/spelling/2026-11-28-real-word.jsonl   # if the owner accepts them
node tools/spelling/to-symbolic-spell.mjs     # the pairs of corrections + collisions into symbolic-spell, then npm test
```

`apply.mjs` finds each message by its text and replaces it in its row of both layers.

| Correction | What happens to the circuits |
| --- | --- |
| word for word | `semantic/`: the wrong word is replaced in the values that quote the message (words, predicate, text, sort, value, name, …). An inflected word also fixes its stem (coluds -> clouds also fixes `sort_words=colud`). A key that now repeats another is removed, as `tools/check.mjs` asks. `syntax/train/`: the word is replaced inside the quoted values (`verb="mkae"` -> `verb="make"`). |
| word boundaries change (split, merge) | `semantic/`: the whole span is replaced where a value quotes it. `syntax/train/`: `sop`, `source` and `accepted_by` are emptied, so the message gets a new label. |
| one wrong word corrected in two ways ("cae" -> car and cat) | the semantic quotes are left as they are and the syntactic circuit is emptied. |

A correction whose new text already exists is skipped. A semantic row is reported for a human look when:

- a part of a split word is still quoted alone;
- a word was corrected in two ways;
- a filler wire held the misspelled word alone and the right spelling is a content word (`text=roteight` -> rotate).

The history in `syntax/verdicts/` keeps the old texts; it is not edited.

**Test run on a temporary copy (2026-11-28; the copy is deleted).**

- 2,121 corrections applied, in 1,706 files.
- 1,793 semantic rows had their circuits changed; 328 keys that now repeated another were removed.
- 814 syntactic circuits had a word replaced; 8 were emptied for a new label (the others had no circuit yet).
- `layers.mjs check` passed.
- `tools/check.mjs --dataset semantic`: rows not conforming went from 1 to 3. The 2 new rows are both among the rows reported for a look (the "cae" row and the "roteight" row). Warnings went from 42,160 to 42,098.
- 5 semantic rows were reported for a human look.

`to-symbolic-spell.mjs`, tested on a copy of symbolic-spell, puts each pair according to its target sentence:

- to eval, when the target is already in eval;
- to train, when the target is already in train;
- otherwise by a stable hash: 20% to eval, 80% to a new `train/webmeet-corrections.csv`.

On the copy it added 1,207 pairs to eval and 4,617 to train. Its overlap test passed. Two other tests fail with or without the new pairs (strategy tests 4 and 5).

Note: `tools/check.mjs` still looks for the tab folders at the root of the repository and checks 0 circuits unless it is given `--dataset semantic`.

## Applied (2026-11-28)

The owner decided the following, and it was done on the dataset itself.

| Count | What |
| --- | --- |
| 183,497 | messages in `semantic/` before |
| 3,815 | collision rows deleted from both layers: the typo copy goes, the existing correct row stays |
| 2,121 | corrections applied in both layers |
| 167 | real-word rows done: 69 corrected in place, 98 deleted because the corrected text was already a message |
| 4 | real-word rows left as they were: "to x" and "to y" mean the end of an arrow ("set the to x of all the arrows to 40"), not "top" |
| 179,584 | messages in `semantic/` after (183,497 - 3,913 deleted) |

- Every deleted row is listed in `2026-11-28-deleted.jsonl` as `{old, keptAs, file}`. A row was deleted only if its text was in the list, the kept text was another row at that moment, and the row was not in the unverified file.
- The 167 real-word sentences stay as separate rows of the syntactic layer only, in `syntax/train/general/real-word-variants/` (see its `SOURCE.md`). In 41 of them, a misspelling was corrected first and only the real-word typo is kept.
- Circuits: 1,855 semantic rows changed and 330 repeated keys removed; 865 syntactic circuits had a word replaced; 8 were emptied for a new label.
- Fixed by hand after the run: the "cae" row (car and cat); the "roteight" row (its filler); "gold da connection" became "bold": a link width, not a colour; "plase" had been read as a chart measure, and "please" is now a filler; the "ic an't" unread wire was removed; and "cloudss" and "editss", where the stem rule had undone the correction. `apply.mjs` no longer makes a stem pair for a doubled ending.
- Still worth a look: "it overlaps a blocks, maybe 1 curvy" (it was "may e 1 curvy", probably "make e 1 curvy"; the circuit still says predicate=may, name="e 1"), "aftershave n2?" (aftershave is in a filler wire), "lt's" -> "let's" (filler), and the "cae" row ("cat" has no wire).
- `layers.mjs check` passes. `tools/check.mjs --dataset semantic` still finds 1 row not conforming, the same one as before ("nothing!", blank sop). There are 41,273 rows with warnings, down from 42,160. Only the two rows above have a new warning.
- symbolic-spell got 1,245 pairs in `dataset/eval/webmeet-utterances.csv` and 4,746 in the new `dataset/train/webmeet-corrections.csv`. These are the corrections, the collisions and the 167 real-word pairs; 112 pairs were already there. Its `npm test`: 8 of 8 pass, before and after.
