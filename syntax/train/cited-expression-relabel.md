# Relabel list: a cited word or letter after a kind noun

Decision (2026-12-03, label majority): in "the letter q", "the word bombs" or "the word 'SALE'" the noun that says what kind of expression is cited is the nominal's `head`; the cited expression is a `dependent` of that nominal or a nominal of its own tied to it by a relation without a marker. Writer guide: soplang-nlu docs/schema/rules.md, Rule 5.5. Judge rubric: soplang-nlu tests/benchmark/syntax/rules.md (same case, L3 otherwise).

## Count (syntax/train/ and syntax/eval/nlu/, 2026-12-03)

| Form | Label occurrences |
| --- | ---: |
| Kind noun as head, cited expression its own nominal (unmarked relation) | 335 |
| Kind noun as head, cited expression as dependent | 127 |
| Cited expression as head, kind noun as dependent (to relabel) | 49 |

Found by a script over the labels: a determiner, then "letter(s)" or "word(s)" right before the cited expression; compounds such as "word cloud" or "letter board" removed by hand. A few kind-head matches are not mentions (about a dozen), which does not change the majority. The judge audit (soplang-nlu .local-data/judge-audit-sonnet) reported about 52 vs 101 on its own sample.

## Rows to relabel (49 distinct texts, 49 label occurrences)

Find each row by its text. Rewrite the nominal so the kind noun is the head and the cited expression a dependent or its own nominal with an unmarked relation; leave the rest of the circuit as it is.

- could you put the word flow along the curve?
- the word flow should trace the whole bend of the arrow, one letter after another along the curve, so it reads with the line
- put then on the Start connector and write the word no on the Approve one
- please select the word Hello in the first paragraph
- change the quote on the word deadline and the mark to link
- change it on the word deadline and the mark to link
- set the mark of Intro to link and on the word deadline
- set the mark of the quote to link and on the word deadline
- set the mark of the quote to italic and on the word deadline
- set its mark to underline and on the word deadline
- set the mark of Intro to strike and on the word deadline
- set the mark of the quote to highlight and on the word deadline
- change it on the word deadline
- set the attrs of Intro to Attrs one and on the word deadline and the mark to link
- set the attrs of the quote to Attrs one and on the word deadline and the mark to link
- set its attrs to Attrs one and on the word deadline and the mark to link
- change Intro on the word deadline and the attrs to Attrs one and the mark to link
- set the mark of Intro to link and the attrs to Attrs one and on the word deadline
- set the attrs of Intro to Attrs one and on the word deadline
- change Intro on the word deadline and the mark to link and the attrs to Attrs one
- change Introduction on the word deadline and the mark to link
- set the mark of Introduction to link and on the word deadline
- set the mark of Introduction to strike and on the word deadline
- change Introduction on the word deadline
- change Intro on the word deadline and the mark to link, then set the text of Intro to Hello there
- change Introduction on the word deadline and the mark to link, then set the title of the document to Quarterly plan
- change Intro on the word deadline and the mark to link
- tell me what the word die means
- i want to know what the word discomfit means
- tell me what the word bounty means
- spell the word restaurant for me
- what is the definition of the word migrate
- can you spell the word umbrella for me
- please spell the word umbrella
- please explain the word catastrophic to me
- spell the word aaron
- how do you spell the word comity, i need to know
- Find every occurrence of the word refund in the description column.
- Show me the rows where the memo contains the word interest.
- Write a 450 word essay on AI efficiency with the average English of a 13 year old teenager, using at least 3 examples involving pokemon and mitosis. Also, every new paragraph must start with a k, and the text must have 5 different paragraphs with a similar length.
- find the word cons
- there at 50 states in the United States of America so if we were to add one more state we would have 51 states, but we would still be the United States of America because the word "States" implies that there are multiple states that make up the UNITED STATES OF AMERICA
- Tell me any events with the word electrician in it
- There's another movie. It's got the word bathroom in it.
- Do you know anything about a science fantasy movie based off a book that has the word fowl in it.
- What does the word genre mean?
- I don't know what the word genre means.
- I like the theater with the word mountain in it.
- Pull up all my reminders from last year that included the word picnic
