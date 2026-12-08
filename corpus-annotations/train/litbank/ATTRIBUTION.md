# LitBank coreference (corpus-annotations/train/litbank)

| | |
| --- | --- |
| Source | LitBank — https://github.com/dbamman/litbank |
| Revision | commit `3e50db0ffc033d7ccbb94f4d88f6b99210328ed8` (repository tarball, SHA-256 `1dc94ccf0ee6bcfb949f879d5786d15547b6295b9b3cd2ac727369cf771f3d20`), downloaded 2026-12-08 |
| Licence | CC BY 4.0, stated in https://github.com/dbamman/litbank/blob/master/README.md (the repository has no LICENSE file); texts are public-domain Project Gutenberg books. Licence text copied as `LICENSE` |
| Taken | `coref/tsv/*.txt` and `*.ann` of all 100 documents (~2,000 words each) |
| Converter | `tools/corpus-annotations/litbank.py`, mapping `corpus-annotations/mappings/litbank.json` |
| Split | LitBank has no official test split: everything is in `train/litbank/` (split `all`) |

## Citation

```bibtex
@inproceedings{bamman-etal-2020-annotated,
  title     = {An Annotated Dataset of Coreference in {E}nglish Literature},
  author    = {Bamman, David and Lewke, Olivia and Mansoor, Anya},
  booktitle = {Proceedings of the Twelfth Language Resources and Evaluation Conference (LREC 2020)},
  year      = {2020},
  url       = {https://arxiv.org/abs/1912.01140}
}
@inproceedings{bamman-etal-2019-annotated,
  title     = {An Annotated Dataset of Literary Entities},
  author    = {Bamman, David and Popat, Sejal and Shen, Sheng},
  booktitle = {Proceedings of NAACL-HLT 2019},
  year      = {2019}
}
```

## What was taken

`<doc>.txt`: one tokenized sentence per line. `<doc>.ann`: `MENTION id sentence start-token sentence end-token text
entity-type mention-type`, `COREF mention chain`, `COP` and `APPOS` relations. The sentence text is detokenized by the
converter (no space before punctuation and clitics like 's n't, none after opening brackets and quotes, straight quotes
paired) so the input reads like normal prose; mention offsets follow the detokenized text (every mention text matched
the source text). One row per sentence: `context` = preceding sentences (last 6), `source_id` =
`<document>#s<sentence index from 0, as in LitBank>`, `domain` = literature.

## Source labels

| Label | Meaning |
| --- | --- |
| PER, FAC, GPE, LOC, ORG, VEH | person, facility, geo-political entity, location, organization, vehicle (ACE types); only these entities are annotated |
| PRON, NOM, PROP | pronoun, common noun phrase, proper name |
| COREF chain id | mentions with the same chain id corefer (singletons are annotated too) |
| COP, APPOS | copula and apposition: linked attribute mentions, not identity; kept in `original` links only |

`original` = `{doc, sentence, mentions: [{id, text, start, end, mention_type, entity, chain, links}]}`.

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

- Only six entity types are annotated: "it" for an idea, event or object outside them has no chain and no entry.
- The detokenization is rule-based: some straight single quotes and old spellings ("'T was") keep odd spacing.
- First-person narrators ("I") are chains in LitBank; their mentions get no entry (first person), but a third-person
  mention may name an "I" as its antecedent (with `antecedent_named` when one exists).
