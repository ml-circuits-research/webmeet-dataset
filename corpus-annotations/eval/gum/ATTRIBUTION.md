# GUM coreference (corpus-annotations/train/gum, eval/gum)

| | |
| --- | --- |
| Source | GUM, Georgetown University Multilayer corpus — https://github.com/amir-zeldes/gum |
| Revision | commit `1d999e5a0327ecb83015007774f6a9be23ecbc41` (repository tarball, SHA-256 `56a515a79af963f8fc7d8ab06f9ec9d06d890b68bcef5dc726962463a3543fc5`), downloaded 2026-12-08 |
| Licence | annotations CC BY 4.0; texts per genre — https://github.com/amir-zeldes/gum/blob/master/LICENSE.md (copied as `LICENSE`) |
| Genres taken | academic (CC BY 4.0), court (CC BY 4.0), interview and news (Wikinews, CC BY 2.5): 75 documents |
| Converter | `tools/corpus-annotations/gum.py`, mapping `corpus-annotations/mappings/gum.json` |

## Left out

| Genres | Why |
| --- | --- |
| bio, voyage | CC BY-SA 3.0 (Wikipedia, Wikivoyage): left out until the owner decides on share-alike |
| essay, fiction, letter, podcast, whow | CC BY-NC-SA (non-commercial) |
| reddit | text not in the repository (needs the reconstruction script), Reddit terms |
| conversation, speech, vlog, textbook, GENTLE test2 genres | not listed in LICENSE.md (Santa Barbara Corpus, speeches, YouTube, OpenStax ...): no stated licence for the text |

## Citation

```bibtex
@Article{Zeldes2017,
   author    = {Amir Zeldes},
   title     = {The {GUM} Corpus: Creating Multilayer Resources in the Classroom},
   journal   = {Language Resources and Evaluation},
   year      = {2017},
   volume    = {51},
   number    = {3},
   pages     = {581--612},
   doi       = {http://dx.doi.org/10.1007/s10579-016-9343-x}
}
```
Annotators: see https://gucorpling.org/gum/ (list in LICENSE).

## What was taken

Data files only (no script of the repository is run): `coref/gum/tsv/*.tsv` (WebAnno TSV 3.2: mentions with entity type,
information status, Wikification identity, coreference and bridging relations), `dep/*.conllu` (the `# text =` line
gives each sentence with its original spacing; the TSV tokens are aligned into it — all sentences aligned) and
`xml/*.xml` (partition and genre). One row per sentence: `input` = the sentence, `context` = the preceding sentences of
the document (last 6), `source_id` = `<document>#s<sentence number from 1>`, `split` = GUM partition (train, dev, test),
`domain` = genre. Official test documents -> `eval/gum/`; train and dev -> `train/gum/`.

## Source labels

| Label | Meaning |
| --- | --- |
| entity | person, place, organization, object, event, time, substance, animal, plant, abstract, quantity |
| infstat | new; giv:act (given, mentioned in the last sentence); giv:inact (given earlier); acc:inf (inferable); acc:com (common ground); acc:aggr (aggregate); auto (as in the source) |
| coref | lexical coreference (not a pronoun) |
| ana | anaphoric pronoun to its antecedent |
| cata | cataphoric pronoun to its postcedent |
| appos | apposition |
| pred | predicative nominal (copula) |
| disc | discourse deixis (a pronoun pointing at an event or proposition) |
| bridge:* | bridging (associative, part-whole, set member, comparison ...): not identity |

Chains = the union of the coref, ana, cata, appos, pred and disc links (checked: identical to the entity ids of
GUM's own `coref/gum/conll` files on every mention pair). `source_link` in a refs entry = the link type(s) joining the
mention to an earlier mention. Bridging stays in `original` only (`bridging`: type, anchor id, anchor text, anchor
sentence). `original` = `{doc, sentence, mentions: [{id, text, start, end, entity, infstat, chain, identity, links,
bridging}]}`; `chain` = the id of the chain's first mention, ids are GUM's span ids.

## How the annotation became `refs`

One `refs` entry per mention of the piece whose chain has an earlier mention (the word lists come from
`corpus-annotations/mappings/<source>.json`, read by the converter):

| Field | Meaning |
| --- | --- |
| kind | `reference` = third-person pronoun or a pointing word said alone (this, that, these, those as the whole mention); `definite` = a mention starting with "the"; `mention` = any other mention (names, possessive or indefinite noun phrases, clauses) |
| piece, word, n | the input text; the mention text; which occurrence of that word (lower case, whole word) in the piece, from 1 |
| start, end | character offsets of the mention in the input |
| refers | `same` = the nearest earlier mention of the chain is in this piece; `outside` = it is in an earlier sentence; `same` with `cataphora: true` = a pronoun that starts its chain, whose next mention follows in the same piece |
| antecedent | the nearest earlier mention of the same chain (for cataphora: the next mention after it) |
| antecedent_named | when the antecedent is a pronoun: the nearest earlier mention that is not a pronoun |
| antecedent_start, antecedent_end | offsets of the antecedent when it is in the piece |
| where, sentences_back, distance | `piece` / `context` (within the 6 sentences of `context`) / `before-context`; how many sentences back; `in-piece` / `previous-sentence` / `farther` |
| entity | the source's entity type of the mention |

First and second person pronouns (I, you, we ...), relative and interrogative pronouns, here/there and generic "one"
get no entry (they are speaker deixis or not anaphors); they stay in `original`. No entry is ever `refers: none`: these
sources do not mark non-referring pronouns (an expletive "it" is simply not a mention), so a pronoun without an entry
is NOT a non-referring pronoun — it is a pronoun outside the annotated entities, or a chain of one mention.

## Known mismatches

- appos and pred links count as coreference here (GUM's own scheme); OntoNotes-style data would not link them.
- A cataphoric pronoun's postcedent ("It remains unclear [what ...]") gets a `mention` entry pointing back to the pronoun.
- Mentions that run over a sentence boundary are cut at the end of their first sentence.
- `disc` (discourse deixis) antecedents are clause-long event mentions.
- Rows whose text is held out elsewhere in the dataset are left out by the shared Builder (stats in
  `imported/_work/corpus-annotations/gum.stats.json`).
