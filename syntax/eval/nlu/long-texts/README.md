# syntax/eval/nlu/long-texts: 100 held-out long texts

This folder holds **exactly 100 long texts** of public corpora with permissive licences: 95 paragraphs of 40 to 400
words and 5 whole documents of 1,000 to 3,000 words. They are held out like the rest of `syntax/eval/nlu/` (see `../README.md`):
never trained on, formalized by Codex only. They are a fixed part of the official benchmark (owner, 2026-11-29). The
other long texts of the same import are in `syntax/train/general/long-texts/` (training); its README describes the
sources, the cleaning, the documents and how long texts are cut for formalization.

## How the 100 were chosen

The criterion was fixed before any of these texts had a circuit, and nothing in it looks at labels, formalizer output
or results. It is the held-out step of `tools/long-texts/select.mjs` (seed `long-2026-11-29`). No language model is
involved.

| Step | Rule |
| --- | --- |
| Units | A text is a paragraph (one row) or a whole document (one row per paragraph, in order, listed in `documents.jsonl`). A dialogue tree, meeting, article, book chapter or photograph is on one side only. When one of its texts is held out, its other rows are left out of the training import. |
| Documents | 5 documents, one from each of: an AMI meeting transcript, a Simple English Wikipedia article, an English Wikipedia article, a how-to (a Wikibooks page; when none qualifies, a chapter of a Gutenberg instruction book; else a Wikinews article), and a Project Gutenberg story chapter. (The fallback for the how-to was added before any labelling, when the run showed that no Wikibooks page reaches 1,000 words.) Within a source, the document is a seeded random choice. |
| Kinds | 95 paragraphs in quotas fixed per kind of text: requests 19 (OpenAssistant, Dolly instructions), meeting notes 10 (AMI summaries), meeting transcripts 8 (AMI speaker turns), how-tos 12 (Wikibooks recipes, Gutenberg instructions), news reports 10 (Wikinews), answer and e-mail-like prose 9 (Dolly responses), scene descriptions 12 (DOCCI), encyclopedic 10 (Wikipedia, Simple English Wikipedia, Dolly contexts), stories 5 (Gutenberg). |
| Lengths | Within a kind, the k-th paragraph is drawn from length band k mod 5: 40–59, 60–89, 90–139, 140–219 and 220–400 words, so every kind spreads from the shortest to the longest. |
| Sources | Within a kind, the sources take turns (the k-th paragraph from source k mod n). |
| Topics | Within a slot (kind, band, source), up to 400 candidates in seeded order are compared, and the paragraph whose content words are farthest from every text chosen so far is taken: distance 1 − Jaccard overlap of the sets of words of four or more letters, function words left out. |

No source of diagram descriptions with a permissive licence was found, so scene descriptions stand for that kind.
The texts, their kinds, lengths and the documents chosen are summarised below (the run's report,
`imported/_work/long-texts/select-report.json`, `heldOut`, is not committed).

## The 100 texts

| Kind | Paragraphs |
| --- | ---: |
| request | 19 |
| how-to | 12 |
| scene description | 12 |
| meeting notes | 10 |
| news report | 10 |
| encyclopedic | 10 |
| answer prose | 9 |
| meeting transcript | 8 |
| story | 5 |

Paragraph lengths: from 40 to 389 words,
median 90. Documents: AMI ES2015a transcript, opening (88 rows, 2,109 words); Affordable Care Act (16 rows, 1,004 words); Fort Eustis (22 rows, 1,550 words); The Art of Public Speaking, chapter 5 (23 rows, 1,150 words); The Adventures of Tom Sawyer, chapter 19 (19 rows, 1,138 words). In all 263 rows. Making the
held-out groups whole left 112 rows of the same dialogues, meetings, articles and chapters out of the training import.

## Labels (2026-11-29)

| Count | What |
| ---: | --- |
| 262 | rows for which Codex (`gpt-6.2-sol`) wrote a circuit that passes `validateSyntax` (texts over 250 words cut and joined as described in the training README; `cuts.jsonl` lists the cuts) |
| 258 | of those judged (`judge-batch.mjs --mode full`, same model): 230 accepted, 28 rejected (20 L3, 7 L1, 1 L6) and replaced by the judge's valid correction |
| 258 | labels in total (`source` and `accepted_by` "codex") |
| 5 | rows with no label: 1 with no valid circuit, 4 with no usable verdict |

As in the rest of `syntax/eval/nlu/`, the self-check is the same model judging its own circuits, not an independent measure.
Details: `soplang-nlu/eval-results/2026-11-29-long-texts-codex/`.

## Layout

`syntax/eval/nlu/long-texts/<source>/NNNN.csv`, columns `text,sop,source,accepted_by`, as in the rest of `syntax/eval/nlu/`. A folder with a
held-out document has its `documents.jsonl`; a folder with a text cut for formalization has its `cuts.jsonl` (see the
training README).
