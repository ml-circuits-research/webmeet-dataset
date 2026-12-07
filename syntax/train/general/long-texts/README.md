# syntax/train/general/long-texts: paragraphs and documents

Most messages of the dataset are short: in 2026-11 the median was 11 words in webmeet, 9 in `syntax/train/general/` and
7 in `syntax/eval/nlu/`, and only about 1% of webmeet messages had more than 50 words. An assistant also gets longer inputs: a
request of several sentences, meeting notes, a procedure, a report, a description of a scene, an encyclopedic
paragraph. This folder holds such texts from public corpora with permissive licences (owner, 2026-11-29), for
training. Exactly 100 texts of the same import are held out in `syntax/eval/nlu/long-texts/` (see its README).

## What is here

| Folder | Kind of text | Licence |
| --- | --- | --- |
| `oasst2/` | requests written by people to an assistant (OpenAssistant), first messages and follow-ups | Apache-2.0 |
| `dolly-15k/` | long instructions, reference contexts and human-written answers (Databricks Dolly) | CC BY-SA 3.0 |
| `ami/` | meeting notes (summaries, decisions, actions, problems) and transcripts (speaker turns) of the AMI Meeting Corpus | CC BY 4.0 |
| `docci/` | detailed descriptions of photographs (DOCCI) | CC BY 4.0 |
| `simple-wikipedia/` | encyclopedic paragraphs and articles, Simple English Wikipedia | CC BY-SA |
| `wikipedia/` | encyclopedic paragraphs and articles, English Wikipedia | CC BY-SA |
| `wikinews/` | news reports (Wikinews) | CC BY 2.5 / 4.0 |
| `wikibooks/` | how-tos: recipe procedures and descriptions (Wikibooks Cookbook) | CC BY-SA 4.0 |
| `gutenberg/` | stories and instruction books in the public domain (Project Gutenberg) | public domain (USA) |

Each folder has a `SOURCE.md` with the URL, the licence quoted from its primary source, the citation, what was taken
and the counts. Not used: WikiHow (its licence is non-commercial) and every other set without a permissive licence.

## The rows

A row is a paragraph of 40 to 400 words, or one paragraph of a document. The columns are those of the rest of
`syntax/train/` (`text,sop,source,accepted_by`), at most 100 rows per file, every text unique in the dataset (also up to
case, spaces and punctuation, and against `syntax/eval/nlu/` and `legacy/`). As in the earlier imports, a text the symbolic-spell
checker would change is left out; its proposal is kept for verification in
`imported/_work/long-texts/spell-candidates.jsonl` and is not sent to symbolic-spell. Texts with links, code,
formulas, tables, e-mail addresses or phone numbers are left out, and so are messages flagged by the source as
personal information.

The candidates come from `tools/long-texts/extract.py` (reads the downloaded data files, never their code), the rows
from `tools/long-texts/select.mjs` (seed `long-2026-11-29`): within a source, the kinds of text take turns, with a cap
of rows per dialogue, article or meeting. The downloads stay out of the repository, in
`imported/_downloads/<source>/`.

## Documents

Some rows are the paragraphs of a whole document of 1,000 to 3,000 words (an article, a story chapter, the opening of a
meeting transcript; a longer text is taken up to 3,000 words, in whole paragraphs). They come after the paragraph rows
of their folder, in the order of the text, and `documents.jsonl` beside the files lists each document:

```json
{"doc": "simple-wikipedia-12345", "title": "...", "url": "...", "kind": "encyclopedic", "words": 1834,
 "paragraphs": [{"n": 1, "text": "...", "row": true}, {"n": 2, "text": "...", "row": false, "reason": "spelling"}]}
```

A paragraph with `row` false is not a row: it is already in the dataset or repeated in the text (a short reply in a
transcript), or the spell checker would change it. It stays in the list so the order of the text is kept. Rows are
found by their text, never by file and line.

## Cutting a long text for formalization

A circuit of a long text is written in one piece when the text is short enough; a longer text is cut into parts, and
the parts' circuits are joined. The cuts follow three rules (owner, 2026-11-29):

1. **A cut is made only where no wire crosses**: at a top-level boundary, where no relation, coordination, tie or
   pointer would span it. The candidate points come from the reader's own structure, not from punctuation: the
   sentences of spaCy's parse (`en_core_web_lg`), each with its own root, and a candidate is kept only when no
   dependency arc of the parse spans it and it is not inside a quotation or a bracket that opens before it and closes
   after it (a quoted sentence is the complement of the verb that introduces it). Punctuation is evidence of such a
   span, never a reason to cut. `soplang-nlu/tests/benchmark/syntax/codex/long-cuts.py` finds the points.
2. **The order of the wires stays the order of the text.** The parts' circuits are concatenated in order, their wire
   ids renamed so they stay unique (an id `n3` of the second part continues the numbering of `n`); nothing is
   reordered. The joined circuit must pass `validateSyntax` for the whole text.
3. **Ties across a cut** (a pronoun, an ellipsis, "then" or "so" at the start of a sentence) are recommended, not
   required, as for any two sentences (rule L6 of the judges). Every cut is recorded in `cuts.jsonl` beside the files,
   `{"text": ..., "cuts": [{"at": <character offset>, "before": <last wire of the part before>, "after": <first wire
   of the part after>}]}`, so a later pass can read the two neighbouring parts together and add the ties.

Codex (`soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs`) gets each part with the previous part of the same
text as read-only `context`: it writes no wire for the context. `long-label.mjs prepare` makes the parts,
`combine` joins the circuits and `publish` writes them here.

**When a text is cut.** A pilot on 40 texts of 40 to 400 words (10 per length band), written once whole and once cut
into parts of about 60 words, gave the same validity both ways (39 of 40; the one failure was a text of code output,
now filtered out), and Codex wrote whole texts faster per word than parts. A judge pass (`judge-batch.mjs --mode
full`) on the 20 texts of 150 to 400 words accepted 15 of 17 whole circuits and 8 of 19 cut ones; most rejections, in
both, were an "and" between two modifiers of one noun ("political and economic differences") written as a discourse
word. So only very long texts are cut: a text of
more than 250 words is cut into parts of about 150 words (`--max-words 250 --part-words 150`); a part never starts or
ends at a point other than the cut points above, and a text with no cut point stays whole. In this import 36 of 6,364
texts were cut (most of them long paragraphs of Gutenberg documents). The pilot is in
`soplang-nlu/eval-results/2026-11-29-long-texts-codex/pilot/`.

## Labels (2026-11-29)

The circuits are written by Codex (`gpt-6.2-sol`, effort medium, 40 rows per call) and kept only when
`validateSyntax(text, sop).valid`; `source` and `accepted_by` are `codex`. A row without a valid circuit after three
attempts keeps an empty `sop`.

| Count | What |
| ---: | --- |
| 6,101 | rows (3,705 paragraphs, 2,396 paragraphs of 41 documents) |
| 6,063 | with a valid circuit (99.4%; about 90% at the first attempt) |
| 300 | rows in the judged random sample (seeded by text, fixed before the run); 289 got a verdict (`judge-batch.mjs --mode full`, the same model): 246 accepted (85%), 43 rejected (33 L3, 9 L1, 1 L2) and replaced by the judge's valid correction |

Validity hardly depends on length: 99.4% for rows under 40 words and for 40–79 words, 99.6% for 80–149, 99.1% for
150–249, 97.3% for 250–399 (cut texts 97.2%, whole texts 99.4%); by sentences, 99.5% for one sentence, 99.3% for 4–11,
98.5% for 12 or more. The judges' rejections are about readings inside a sentence, not about length; the most common
(about half) is an "and" or "or" between two modifiers of one noun ("political and social structure", "fruit and
vegetable themes") written as a dependent or a discourse word, where the judge wants a coordination; then relative
"who"/"which" kept only as a marker, a shared verb without `ellipsis`, and "Thank you for ..." written as imperative.
The run, its logs and the analysis are in `soplang-nlu/eval-results/2026-11-29-long-texts-codex/`.

## Ties across sentences: what the circuits do

Measured over the 6,325 circuits of the run (texts of several sentences: 4,810, with on average 10.5 clauses and 4.5
relations or coordinations between two clauses):

| Sentence start | How it is written |
| --- | --- |
| "And", "But" | as the `conjunction` of a coordination of the clauses of the two sentences (And 67, But 113) or as a `discourse` word of the second sentence (And 162, But 90); both pass (rules.md) |
| "So", "Then" | mostly `discourse` (So 203 of 219, Then 43 of 66), sometimes a coordination |
| "However", "Also" | a `modifier` of the clause (76 of 88, 82 of 82) |
| a pronoun ("It", "They", "He", "This") | a plain nominal of its own sentence; nothing ties it to its antecedent (the schema has no coreference wire) |

So a later sentence is tied to an earlier one only through a coordination of their clauses; most sentences stand side
by side in the order of the text, as rule L6 allows. A pass that adds ties across sentences (and across the cuts of
`cuts.jsonl`) would start from these cases.
