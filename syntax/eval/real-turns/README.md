# Real turns (evaluation only)

957 whole English messages that real users typed to a chat assistant, kept for measuring the readers (1,600 until
2026-12-08; see "Turns moved to training" below). **Evaluation
only**: nothing is trained or tuned on them (the rule of the dataset: a path with an `eval` folder never reaches
training; see [the map](../../../README.md)).

| What | Where |
| --- | --- |
| The turns | `sample.jsonl`: one JSON line per turn, `{id, source, source_id, turn, text}`; texts and ids exactly as drawn on 2026-12-03 (less the 643 moved turns) |
| Licences | `sources/<source>/ATTRIBUTION.md` and `LICENSE` |
| Who reads them | the official syntax benchmark (soplang-nlu `tests/benchmark/syntax/official/run-v4.mjs`: a fresh 10% at every run, cut into pieces) and the official semantic-goal benchmark (`tests/benchmark/semantic-goal/run-official.mjs`: whole turns) |
| Where it came from | soplang-nlu `eval-results/2026-12-04-official-2/real/` (moved here on 2026-12-07; the run folder keeps its report) |

## The sources

| Source | Turns, and why they are here |
| --- | --- |
| MT-Bench | 160: both turns of all 80 records, read independently; follow-ups and multi-part requests |
| ARC-Challenge | 100: a frozen subset of the test split; questions with lettered answers. CC-BY-SA-4.0 (share-alike): evaluation only, never imported elsewhere |
| IFEval | 220 + 321: the public and transfer pools; constrained instructions, passages, formatting |
| Public fixtures | 6: texts with attachments and names |
| WildChat-1M | 400: a seeded 10% reserve of conversations from two pinned shards; real first turns, pasted material included |
| OpenAssistant oasst2 | 193: the validation split, English prompter turns |
| GSM8K | 200: the test split, question only; multi-sentence word problems |

Within each new source, two thirds of the quota went to turns with a line break, a list marker, a quotation, several
sentences or at least 100 words. Both passes used a seeded SHA-256 order of the source ids. 807 of the turns are the
inputs of the earlier public run, byte for byte. The selection code is `tools/real-turns/` of this dataset.

## Turns moved to training (2026-12-08)

Owner decision of 2026-12-08: the semantic-goal benchmark got a fresh pool of texts that never reached any of our data
(`../../../semantic-goal/eval/fresh/`), and the old semantic-goal eval rows with a validated goal became training
rows. Their texts left this file too, keyed by text: 643 turns (MT-Bench 76, IFEval 93, IFEval transfer 147, WildChat
168, oasst2 67, GSM8K 92). The 2,788 pieces of these turns (cut as `run-v4.mjs` cuts them) gave 2,103 training rows
with an accepted reading from the verdict store (`../../train/general/real-turns-from-eval/`; 419 repeated pieces, 102
pieces already training texts, 145 never judged and 19 with no accepted reading left out). The official syntax
benchmark v4 draws from the 957 turns left (ARC 100, fixtures 6, and the rest of each source). Made by soplang-nlu
`tools/eval-to-train.mjs`.
