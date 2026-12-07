# lexicon: the English word tables of the readers

The curated word tables that soplang-nlu's semantic-goal rules and checker read, in SOP Lang. They are the source of
truth: edit them here.

| Folder | What it holds |
| --- | --- |
| `en.goal/` | the grammar (function) words, linking words, auxiliaries, word sequences, wrappers, cue words of the acts, common verbs and the decision tables of the semantic-goal layer; `schema.sop` describes their wires |
| `en.valency/` | English verb frames and part-of-speech usage counts imported from Princeton WordNet 3.1 (`README.md`, `LICENSE`, the importers) |
| `en.forms/` | irregular forms and number words, imported from sop-knowledge-worlds by `import.mjs` (do not edit `forms.sop`: run the importer again) |

Only function words, linking words, auxiliaries, number words and common verbs are named by hand; the WordNet tables
are imported whole.

## How soplang-nlu uses it

soplang-nlu does not read this folder at runtime. `npm run lexicon:sync` in soplang-nlu copies the tables (the `.sop`
files and the licence) into its local data folder (`SOP_NLU_LOCAL_DATA/lexicon/`, beside the installed models), marked
generated; the library reads only that copy, so a reader works without the dataset. soplang-nlu's
`tests/lexicon.test.mjs` fails when the installed copy differs from this folder, and reports the frequent words of the
dataset's texts that no table here knows (information, not a failure).

## History

Until 2026-12-07 these tables were in soplang-nlu, folder `worlds/` (23 commits, the last one "Goal rules fix 6" of 2026-12-07); their history
is there: `git log -- worlds` in soplang-nlu. They were copied here unchanged on 2026-12-07, apart from the command
paths in `en.valency/README.md` and `en.forms/import.mjs`, so that they are curated next to the data.
