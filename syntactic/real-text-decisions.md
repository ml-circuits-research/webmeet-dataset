# Whole-turn label decisions · 2026-12-03

The writer guide in `soplang-nlu/docs/schema/rules.md` and the judge rubric in `soplang-nlu/tests/benchmark/syntax/rules.md` contain the same rules and worked circuits under “Whole turns, lists and quoted material”.

| Construction | Decision in syntax v3 |
| --- | --- |
| Paragraph or heading | Keep surface order. Read a verbal heading normally and a bare nominal heading as a fragment. Soft wraps preserve dependencies. Independent blocks need no tie. |
| Question and answers offered | Keep the interrogative and every option. A bare nominal option is a fragment with a nominal complement. Layout supplies no answer or conjunction. |
| Enumeration | Put a letter or numeral in its own nominal and tie it to the item by an unmarked relation. Preserve each item's internal grammar. |
| Quotation after an instruction | Keep the instruction and read the passage's clauses in order. Use a relation for a quoted clause functioning as an argument. An independently presented passage may stand alongside the instruction. A short mentioned expression can be one nominal. |
| Markdown and code | Retain the existing tokenizer's words. Cover visible word-like format symbols. A layout prefix may be a nominal tied to its part. Code mentioned as surface text may be a literal nominal, in a fragment if standalone. |
| Cited word or letter after a kind noun ("the letter q", "the word bombs") | Label majority (462 vs 49): the kind noun is the head; the cited expression is a dependent or its own nominal tied by an unmarked relation. Rows to relabel: [cited-expression-relabel.md](cited-expression-relabel.md). |

## Owner questions

Do downstream consumers need explicit document hierarchy, the extent of a quotation, or option membership independently recoverable from the circuit without the source layout? Syntax v3 records words, local ties and order. Typed document structure would be a schema decision. The related literal-text question is whether a consumer needs to reconstruct punctuation byte for byte without the source. The alignment checker currently compares words. Labelling can proceed under the conventions above.

Should the single tokenizer word `cannot` receive a prescribed key when the text expresses both modality and negation? The current alignment permits one occurrence on one key. The rejection audit found judges asking for both roles. Choosing a canonical role or changing tokenization needs an owner decision.
