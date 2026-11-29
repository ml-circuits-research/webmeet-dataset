# ami (long texts)

| Field | Value |
| --- | --- |
| Source | AMI Meeting Corpus, manual annotations 1.6.2 (University of Edinburgh and partners) |
| URL | https://groups.inf.ed.ac.uk/ami/corpus/ (`ami_public_manual_1.6.2.zip`: `abstractive/*.abssumm.xml`, `words/*.words.xml`, `segments/*.segments.xml`) |
| Licence | CC BY 4.0. Licence page (https://groups.inf.ed.ac.uk/ami/corpus/license.shtml): "The AMI corpus and its annotations are released under the Creative Commons Attribution 4.0 license agreement (also called CC BY 4.0)." The same in `LICENCE.txt` of the zip. |
| Citation | Carletta et al., 'The AMI Meeting Corpus: A Pre-Announcement', MLMI 2005 |
| Imported | 2026-11-29 |

1066 rows: 608 paragraphs and 4 documents (458 paragraph rows; `documents.jsonl` keeps their order, with 27 paragraphs that are not rows (already in the dataset, repeated, or with a spelling the checker would change)). Words per row: median 45, 90th percentile 119, longest 271; 55,859 words in all. Kinds: meeting-transcript 458, meeting-turn 397, meeting-abstract 78, meeting-decisions 68, meeting-problems 43, meeting-actions 22.

What was taken: Meeting notes: the hand-written abstractive summaries of each meeting, one row per section (`meeting-abstract`, `meeting-decisions`, `meeting-actions`, `meeting-problems`; the sentences of a section joined in order). Meeting transcripts: speaker turns of 40-300 words (`meeting-turn`; the words of one speaker between turns of others, from the manual word-level transcript, with words broken off in speech left out, hesitations such as "um" kept). Documents: the opening of a meeting transcript (`meeting-transcript`), one turn per paragraph. A meeting is on one side only.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
