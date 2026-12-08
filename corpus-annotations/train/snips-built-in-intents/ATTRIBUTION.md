# snips-built-in-intents: annotations of SNIPS built-in intents 2016 (sonos/nlu-benchmark)

The rows of `corpus-annotations/train/snips-built-in-intents/` (and its other part, if any): every annotated user turn of the source, with the source's own labels in `original` and the mapped columns `goal_types`, `roles`, `refs` (see `../../README.md`).

| Field | Value |
| --- | --- |
| Source | SNIPS built-in intents 2016 (sonos/nlu-benchmark) |
| URL | https://github.com/sonos/nlu-benchmark (2016-12-built-in-intents) |
| Downloaded file | the data files named in the converter (no single archive; downloaded 2026-11-28/29) |
| Licence | CC0 1.0. LICENSE of the repository (copied as LICENSE). |
| Citation | Coucke et al. 2018 (as above). |
| Converter | `tools/corpus-annotations/intents.py`; mapping `corpus-annotations/mappings/snips.json` |
| Split | all -> train/. |
| Rows (2026-12-08) | train 328, eval 0 |

## What the source's labels mean (column `original`)

| Field | Meaning |
| --- | --- |
| `intent` | one of 10 intents |

## Known mismatches with our terms

- Its slot fields compare commercial services' outputs; they are not gold labels and are not used.

Left out by the exclusions (counts of this build): .
