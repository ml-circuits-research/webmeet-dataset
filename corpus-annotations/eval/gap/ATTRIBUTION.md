# GAP gendered ambiguous pronouns (corpus-annotations/train/gap, eval/gap)

| | |
| --- | --- |
| Source | GAP Coreference Dataset (Google) — https://github.com/google-research-datasets/gap-coreference |
| Revision | commit `83135f26025cdd705c04f77e940d0c9201116b80`; SHA-256: gap-development.tsv `b9a01434fcf58d8c2f9bc762480c27e58ce466cf1ffe8b09cfecbc7a20d2d634`, gap-validation.tsv `2d784f66b390404f554704b9aef6dcde8845e79dda9886b8391cf7e9a24fdb98`, gap-test.tsv `1c35e36d5b14f6313ec3f6cd67b275de282595dd59e59390e00cfff9897a6819` |
| Licence | Apache License 2.0 — https://github.com/google-research-datasets/gap-coreference/blob/master/LICENSE (copied as `LICENSE`). The snippets are Wikipedia text (Wikipedia itself is CC BY-SA). |
| Taken | development (2,000) + validation (454) -> `train/gap/`; test (2,000, the official evaluation split) -> `eval/gap/` |
| Converter | `tools/corpus-annotations/gap.py`, mapping `corpus-annotations/mappings/gap.json` |

## Citation

```bibtex
@inproceedings{webster2018gap,
  title =     {Mind the GAP: A Balanced Corpus of Gendered Ambiguous Pronouns},
  author =    {Webster, Kellie and Recasens, Marta and Axelrod, Vera and Baldridge, Jason},
  booktitle = {Transactions of the ACL},
  year =      {2018}
}
```

## What was taken and how

One row per example. `input` = the whole GAP snippet (about a paragraph, often several sentences; GAP gives no sentence
boundaries, so the snippet is not split), `context` empty, `source_id` = GAP ID, `split` = file name, `domain` =
wikipedia. `original` = `{id, pronoun, pronoun_offset, A, A_offset, A_coref, B, B_offset, B_coref, url}`.

| GAP label | refs entry (one, kind `reference`, the pronoun at its offset) |
| --- | --- |
| A-coref TRUE | `refers: same`, antecedent = name A with offsets, `gap_label: A` |
| B-coref TRUE | `refers: same`, antecedent = name B with offsets, `gap_label: B` |
| both FALSE ("neither") | `refers: unknown`, `gap_label: neither`: the pronoun refers to neither candidate name. GAP does not say whether its antecedent is another name in the snippet, outside it, or absent, so this is NOT `outside` and NOT `none` |

`candidates` = [A, B]. GAP marks one occurrence of each name; when that occurrence comes after the pronoun but the same
name string also appears before it, the antecedent offsets point to the nearest earlier occurrence
(`name_occurrence_moved: true`; the GAP offset stays in `original`); otherwise a later name gets `cataphora: true`.
`where` = piece, `sentences_back` = 0, `distance` = in-piece for every resolved entry (the whole snippet is the piece).

## Known mismatches

- Only one pronoun per snippet is labelled; the other pronouns of the snippet have no entry.
- Names in GAP are often partial ("Dehner" for "Jeremy Dehner"); the antecedent is the name as GAP marks it.
- The `M*nchen`-style asterisks are in the source text (GAP's own normalisation).
