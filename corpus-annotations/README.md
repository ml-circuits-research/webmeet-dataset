# Corpus annotations: the human labels of the public corpora

The syntax layer took only the **texts** of the public dialogue and NLU corpora (`../syntax/train/general/<source>/`).
This layer keeps their **annotations**: dialogue acts and intents, slots with their text spans, dialogue-state
references, and the coreference chains of four coreference corpora. Each annotated turn is one row, with the source's
own labels kept as they are (`original`) and three columns mapped to our terms: `goal_types` (the 20 wire types of the
semantic-goal layer), `roles` (our role keys, with the text span) and `refs` (a word that refers to something said
before, with its antecedent).

What it is for:

1. Training the semantic-goal hint heads of soplang-nlu's syntacticSegmenter (act, role, reference), next to the labels
   computed from our own judged circuits.
2. Hints and checks for the semantic-goal layer (which turn answers a question, which one corrects or agrees, what a
   pronoun points back to).

Nothing here is a circuit, and nothing was judged by us: these are the corpora's labels, mapped by tables.

## The rule: train and eval

| Folder | What it holds |
| --- | --- |
| `train/<source>/NNNN.csv` | **Training**: the source's training (and development) splits, at most 100 rows a file |
| `eval/<source>/NNNN.csv` | **Held out**: the source's **official test split** only, and of it only the turns whose text is no training text anywhere in the dataset (`syntax/train/`, `semantic-goal/train/`, `legacy/semantic/`, this layer's `train/`). Never trained on |
| `mappings/<source>.json` | The mapping tables: source label -> our term (data, read by the converters; every source label is listed, `null` = not mapped) |

A path with a folder named `eval` never reaches training (`../README.md`, "Train and eval"). soplang-nlu
`lib/dataset-paths.mjs` finds `corpus-annotations/eval/` by its name (`datasetEvalDirs`, `heldOutTexts`), so every
builder that uses the held-out helpers leaves its texts out; `node tools/layers.mjs check` fails when an input of
`eval/` is a training text.

**Why most test splits are small here.** The syntax import of 2026-11-29 took the texts of every split of SGD, MultiWOZ,
TreeDST, TOPv2, CLINC150 and the 2019 multilingual set as syntax training messages. Those test turns are training texts
now; they could only be held out by taking them out of `syntax/train/general/` (an open decision for the owner, see
"Open points"). SMCalFlow (validation dialogues) and PRESTO (test split) were never imported for training, so their
evaluation splits are whole here.

## Exclusions

Built by `tools/corpus-annotations/<source>.py` with the shared `tools/corpus-annotations/common.py`:

| Step | What is left out |
| --- | --- |
| Held-out texts | `node tools/corpus-annotations/texts.mjs` writes every held-out text (soplang-nlu `heldOutTexts()`: every `eval` folder of the dataset, this layer's included, and the evaluation sets of soplang-nlu's run folders; each context message on its own) and every training text, as normal forms (lower case, letters and digits only), to `imported/_work/corpus-annotations/`. A training row whose input is held out is left out |
| Whole dialogues | A training dialogue that says a held-out text of 3 words or more is left out whole, unless that text is said in 3 or more dialogues of the source ("thank you very much", "the second one"): such a text identifies no dialogue, and only its own rows go |
| Test rows | Kept in `eval/` only when the text is no training text anywhere and not repeated |
| Rows with no annotation | A turn with no source label at all is no row (Taskmaster: about 280,000 user turns with no labelled span) |
| Languages | English only (PRESTO en-US without the code-mixed rows; the English files of the multilingual set) |

The counts of each build are in `imported/_work/corpus-annotations/<source>.stats.json` (local) and in each source's
`ATTRIBUTION.md`.

## The columns

`input` comes first on purpose: the held-out helpers of soplang-nlu read the first two cells of a CSV row as texts, and
a context cell there would hold out the earlier turns of the eval dialogues, which are syntax training messages.

| Column | Contents |
| --- | --- |
| `input` | The user turn (or, for the coreference corpora, one sentence), spaces collapsed |
| `source_id` | The upstream id: dialogue id `#` turn index, file `:` line, example id |
| `context` | The earlier turns, in the format of the semantic-goal rows: messages separated by an empty line, a system turn starting with `response: `; the last 6 messages, each cut at 400 characters (`[…]`). Empty for single queries |
| `split` | The source's split name (train, dev, val, test, valid, a fold, a file name) |
| `domain` | The source's domain, service, intent or genre |
| `goal_types` | JSON list of our semantic-goal types the turn expresses (`query`, `task`, `answer`, `agreement`, `disagreement`, `correction`, `expressive`, `acknowledgement`, `opinion`); empty when the source's labels say nothing we can map |
| `roles` | JSON list of `{role, text, start, end, slot}`: a span of the input (character offsets) with our role key (`time`, `location`, `source`, `destination`, `theme`, `agent`, `recipient`, `accompanier`, `quantity`, `duration`, `frequency`, `instrument`, `cause`, `beneficiary`, `possessor`, `exception`, `property`, `most`) and the source's slot name. `property` and `quantity` are keys of a wire, not roles: kept because they mark a describing value or an amount |
| `refs` | JSON list of references, in the style of the semantic-goal rows' `refs` (below) |
| `original` | JSON: the source's own annotation of the turn, unchanged in meaning (some long fields left out for size, named in the source's `ATTRIBUTION.md`) |

### `refs`

| Field | Meaning |
| --- | --- |
| `kind` | `reference` (a pronoun or pointing word, or a source-marked reference), `definite` ("the X"), `mention` (another anaphoric mention), `name` (a person found by name, SMCalFlow), `action` (the agent's last proposal: "yes", "the second one"), `context-value` / `given` (PRESTO), `blank` (WinoGrande), `refer` (an SMCalFlow refer of an unlisted type) |
| `piece`, `word`, `n`, `start`, `end` | The input, the referring word or phrase, its occurrence number in the piece (lower case, whole word), its offsets. `word` is `null` when the source marks no word; for SMCalFlow, TreeDST and PRESTO it is filled only when the turn holds exactly one anaphoric word (`word_by` says so) |
| `refers` | `same` (the antecedent is in the input), `outside` (earlier, in the context or the session), `none` (never written: no source marks a non-referring pronoun), `unknown` (GAP "neither") |
| `antecedent`, `antecedent_start`, `antecedent_end` | The antecedent text (offsets when it is in the input) |
| `where`, `antecedent_turn`, `sentences_back`, `distance` | Where the antecedent is: `piece`, `context`, `before-context`, `session`, `system-reply`, `contacts`; how many messages (or sentences) back; `in-piece`, `previous-sentence`, `farther`, `previous-turn`, `earlier-turn`, `unknown` |
| `antecedent_by` | When the source names no antecedent turn: how we chose it (SMCalFlow: the agent's last message that described an entity; TreeDST: the earlier turn that added the domain). A guess, not a label |
| `type`, `slot`, `entity` | The source's type of the thing referred to, the slot that holds it, the entity type |

## Sources

| Source | Licence | What it annotates | Train rows | Eval rows |
| --- | --- | --- | ---: | ---: |
| [`smcalflow`](train/smcalflow/ATTRIBUTION.md) | CC BY-SA 4.0 | Programs (dataflow) per turn: goal types, roles from arguments, `refer` calls (references) | 109,842 | 9,487 |
| [`treedst`](train/treedst/ATTRIBUTION.md) | CC BY-SA 3.0 | Tree dialogue states and system acts: goal types, answers, corrections, roles, `reference` nodes | 139,473 | 367 |
| [`multiwoz`](train/multiwoz/ATTRIBUTION.md) | MIT | MultiWOZ 2.1 dialogue acts (user acts written by heuristics) and spans | 63,055 | 264 |
| [`sgd`](train/sgd/ATTRIBUTION.md) | CC BY-SA 4.0 | Dialogue acts, intents and slot spans | 176,075 | 840 |
| [`taskmaster`](train/taskmaster/ATTRIBUTION.md) | CC BY 4.0 | Argument spans (no acts) | 261,968 | 0 |
| [`topv2`](train/topv2/ATTRIBUTION.md) | CC BY-SA 4.0 | Nested intents and slots | 138,792 | 1,934 |
| [`fb-multilingual-2019`](train/fb-multilingual-2019/ATTRIBUTION.md) | CC BY-SA | Intents, slots, reminder references (English) | 33,343 | 377 |
| [`presto`](train/presto/ATTRIBUTION.md) | CC BY 4.0 | Function calls, marked corrections, context-inferred arguments (en-US) | 57,160 | 27,480 |
| [`clinc150`](train/clinc150/ATTRIBUTION.md) | CC BY 3.0 | One intent of 150 (or out of scope) | 18,309 | 392 |
| [`nlupp`](train/nlupp/ATTRIBUTION.md) | CC BY 4.0 | Multi-label intent modules and slots | 3,052 | 0 |
| [`snips-nlu-benchmark`](train/snips-nlu-benchmark/ATTRIBUTION.md) | CC0 1.0 | Intents and slot spans | 13,644 | 53 |
| [`snips-built-in-intents`](train/snips-built-in-intents/ATTRIBUTION.md) | CC0 1.0 | Intents | 328 | 0 |
| [`gum`](train/gum/ATTRIBUTION.md) | CC BY 4.0 (annotations); texts per genre, only CC BY genres taken | Coreference chains and bridging (academic, court, interview, news) | 2,957 | 335 |
| [`litbank`](train/litbank/ATTRIBUTION.md) | CC BY 4.0 | Coreference in 100 public-domain novels (6 entity types) | 8,530 | 0 |
| [`gap`](train/gap/ATTRIBUTION.md) | Apache-2.0 (snippets from Wikipedia, CC BY-SA) | One pronoun per snippet and two name candidates | 2,454 | 1,998 |
| [`winogrande`](train/winogrande/ATTRIBUTION.md) | CC BY (dataset; code Apache-2.0) | A blank and two candidates (Winograd schema) | 41,665 | 0 |
| **All** | | | **1,070,647** | **43,527** |

The share-alike sources (CC BY-SA) were already accepted for the syntax layer's texts; their folders here are under
the same licence.

## Counts (training side, 2026-12-08)

| Mapped column | Labels |
| --- | --- |
| `goal_types` | query 238,539; task 219,526; answer 93,897; agreement 86,904; expressive 39,470; correction 37,598; disagreement 19,504; opinion 264; acknowledgement 50 (673,788 rows have one) |
| `roles` | time 316,860; theme 235,524; property 174,058; location 98,935; quantity 50,932; destination 46,039; recipient 35,388; source 32,438; instrument 23,048; accompanier 21,112; duration 9,860; frequency 5,103; cause 3,202; agent 2,605; beneficiary 2,475; possessor 2,279; exception 1,060; most 540 (1,061,458 spans, 2.16 million words, in 683,313 rows) |
| `refs` | blank 41,665 (same); reference 48,614 (outside 36,493, same 11,858, unknown 263); name 18,478; action 7,287; mention 8,193; definite 3,233; refer 1,308; context-value 963 (107,981 rows have one); 29,770 `reference` entries name their word |
| `refs` distance | in-piece 55,926; previous sentence 6,172; farther 6,801; previous turn 20,995; earlier turn 6,578; unknown 14,529 |

## How good the mapping is (hand check, 2026-12-08)

| Check | Result |
| --- | --- |
| 20 random rows of the dialogue and intent sources (40 mapped labels) | 37 of 40 labels right (92.5%); 17 of 20 rows with every mapped label right. Wrong: a TOPv2 alarm name "Thursday" as theme, a PRESTO list label as theme (fixed since: an item is added to a list, destination), an NLU++ "1 nights" as time. Missing, not wrong: 5 rows lack a type the turn has ("Thanks" before a request; an unprompted criterion; a request out of the source's scope) |
| 12 random SMCalFlow and TreeDST references with a word | The word right in 8 of 12 before the fix of the pairs that do not refer ("is there", "this morning", "one day": `anaphor_skip` in the mappings); the SMCalFlow antecedent is only the agent's last message (salience), a weak label |
| 10 random GUM and LitBank references | 10 of 10 match the source |

Read the mapped columns as **hints with known noise**: goal types and roles from the source's labels are reliable where
the source is human-annotated (SGD, TreeDST, SMCalFlow, TOPv2, SNIPS, NLU++, CLINC150, PRESTO, Taskmaster); MultiWOZ 2.1
user acts were written by heuristics; a reference `word` chosen by `word_by` and an antecedent chosen by
`antecedent_by` are our guesses, not the source's labels.

## Rebuilding

```
node tools/corpus-annotations/texts.mjs          # the held-out and training text sets (run first, ~1 min)
python3 -I tools/corpus-annotations/smcalflow.py  # and treedst, multiwoz, sgd, taskmaster, topv2 (also fb-multilingual-2019),
                                                  # presto, intents (clinc150, nlupp, snips-*), gum, litbank, gap, winogrande
node tools/layers.mjs check
```

The converters read the downloaded data files in `imported/_downloads/` (never the sources' code) and rewrite their
source's folders. The mapping tables are data: change a table, run the converter again.

## Open points for the owner

| Point | What it would change |
| --- | --- |
| Test turns already in syntax training (SGD 41,439, TreeDST 22,522, TOPv2 36,778, MultiWOZ 7,107, CLINC150 5,108, the 2019 set 8,238; also within the sources that share texts with other sources of this layer) | Moving them from `syntax/train/general/` to here as `eval/` would give real held-out test sets for the hint heads, at the cost of those syntax training messages |
| GUM genres bio, voyage (CC BY-SA 3.0); conversation, speech, vlog, textbook (no licence stated in the repository) | More coreference, the conversation genre above all |
| MultiWOZ 2.3 coreference (`lexmen318/MultiWOZ-coref`) | The repository states no licence: not downloaded |
| WinoGrande `blank` rows | They test a choice between two names, not a pronoun: a reader of `reference` entries should skip them |
