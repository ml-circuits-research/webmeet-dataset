# Real-segment pieces: clause pieces with circuits derived from the judged real-segment labels

Training labels for short-text syntax readers (brainVSS) on the **clause pieces** that the tiny cutter of soplang-nlu
(`strategies/cutter/`, checkpoint `ckpt-it2`, 5.4 MB) makes of a long text. Cut-then-read cuts a long text into pieces,
a short-text reader reads each piece, and code joins the circuits (soplang-nlu `strategies/cut-then-read/`). These rows
teach the reader the pieces as the cutter makes them: subordinate and relative clauses without their linking word,
clauses without subject, verbless noun phrases.

**No model wrote these circuits.** Each piece's circuit is cut out of the judged circuit of its source row.
`written_by` is `derived-from-gold`; `accepted_by` is the source row's `accepted_by` (`agreement`, `judge`,
`judge-codex-written`, `judge-deepseek-written`, `unanimous-3`).

## Source

| What | Value |
| --- | --- |
| Source rows | every row of [../real-segments/](../real-segments/README.md) with a circuit (all folders: gsm8k, oasst2, wildchat, qa-pipeline), 37,819 rows, at webmeet-dataset commit `8c5045a4d2d894369c05cdf47dd68f17453e4aab` (the last change of that folder) |
| Cutter | soplang-nlu `.local-data/cutter/ckpt-it2` (tiny-it2) with the DeepSeek style token (`--style=deepseek-flash`, as in the tiny cutter's measures), CPU, about 2 ms per text |
| Scripts | soplang-nlu `strategies/cutter/derive-pieces.mjs` (cut and derive), `strategies/cutter/write-pieces.mjs` (text checks, this folder) |
| Results | soplang-nlu `eval-results/2026-12-05-pieces-c17/README.md` |

## How a piece's circuit is derived

A piece is a set of words of the source text, and its joint (the linking words before it that belong to no piece).

| Rule | What happens |
| --- | --- |
| A wire whose words all lie in the piece | kept whole |
| A wire with words in the piece and in the joint | its values in the joint are dropped |
| A wire with words in the piece and in another piece | the piece is dropped (the cut splits a wire) |
| A value that crosses the edge of the piece | the piece is dropped |
| A wire with no word in the piece | dropped (the ties to other pieces are dropped with it) |
| A relation or coordination without words | kept when the wires it ties are kept |
| A pointer to a dropped wire | removed (a clause loses a subject or complement outside the piece) |
| A relation with a word in the piece but an end outside; a coordination with a word in the piece and fewer than two conjuncts inside | the piece is dropped |
| A piece with no clause (a noun phrase alone) | its top nominals become the complements of a `form=fragment` clause |
| A `nonfinite` piece opened by the joint "to", whose clause has no subject and starts with its verb | `form=imperative`: read alone, "repaint the fence" is a command; the join of cut-then-read sets the form back to nonfinite |
| A piece with gaps (a clause interrupted by a relative clause) | read as its runs joined by a space (`pieceText`) |
| The result | must pass `validateSyntax` on the piece's text; literal pieces and one-piece cuts give no row |

Cuts both as the cutter makes them (max 0) and with short pieces merged back along their attachments up to 20 words
(max 20, cut-then-read `mergePieces`) were derived; the rows here are the union, one row per piece text.

## Checks by text

Dropped: a piece, or its source row, that is an evaluation text or a sentence of one (`syntax/eval/nlu/`, the official
benchmarks 1-3 with ARC, the public prompts, the locked dev and fresh-f sets of soplang-nlu, the real-segments dev
set, the 140 qa-formaliser measure/dev rows), or a piece of 5 or more words contained in one of them (300 source rows,
252 pieces); a piece that is already the text of a real-segment row (68); a repeated piece text (the first is kept;
3,133 repeats had another circuit).

## Columns

`text`, `sop` (the derived circuit), `source` (the source row's `source`), `accepted_by`, `written_by`
(`derived-from-gold`), `piece_kind` (the cutter's kind: main, sub, rel, nonfinite, paren), `source_text` (the whole
text of the source row).

## Counts

| Source | Rows |
| --- | ---: |
| gsm8k | 11,506 |
| oasst2 | 4,397 |
| wildchat | 32,361 |
| qa-pipeline | 42 |
| All | 48,306 |

| Piece kind | Rows |
| --- | ---: |
| main | 26,155 |
| sub | 6,921 |
| nonfinite | 10,241 |
| rel | 4,054 |
| paren | 935 |

Words per piece, 1-5 / 6-10 / 11-20 / 21-40 / 41+: 18,036 / 18,212 / 11,192 / 815 / 51.

Of the 56,759 pieces of the 19,508 rows that the cutter cuts into two or more pieces (max 0), 256 are literal and
47,237 (83%) are derived cleanly; the others are dropped because the cut splits a wire (4,049), a relation with a word
in the piece ties outside it (3,284), a coordination with a word in the piece has its conjuncts outside (1,013), or a
value crosses the edge of the piece (919).

## Stated quality

A piece's circuit is as good as its source row's circuit (see the stated quality of `../real-segments/`), restricted
to the piece. The cut is the tiny cutter's and is not checked: a wrong cut that keeps whole wires (a subject cut off
its verb, a list split) still gives valid pieces, each read correctly as the text it is. Of the rows whose pieces were
all derived (13,782 at max 0), joining the derived pieces again with the cut-then-read join reproduces the whole
circuit's core for 64.5% with the cutter's attachments and 73.0% with attachments read off the gold circuit; the misses are mostly cuts that
split a subject or complement off its clause (no joint, so the join adds no tie), relations started at another wire
of the same clause, coordinations of three or more conjuncts split across pieces, and the join's forced forms.

History: the first version of this folder (commit `03279b3d6`, 28,088 rows) was cut without a style token by mistake,
a mode the cutter never saw in training (coarser cuts, 73% of pieces derived, reverse check 51%/61%); it was replaced
by this one.
