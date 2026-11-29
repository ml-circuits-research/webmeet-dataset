# mtop (held out)

| Field | Value |
| --- | --- |
| Source | MTOP (Facebook), English |
| URL | https://fb.me/mtop_dataset ; data file https://dl.fbaipublicfiles.com/mtop/mtop.zip (`mtop/en/test.txt`, column 4, the utterance) |
| Licence | CC BY-SA 4.0. The licence file inside the zip, `mtop/LICENSE.txt`, starts: "Attribution-ShareAlike 4.0 International" (the full Creative Commons legal code; byte for byte the same file as TOPv2's `LICENSE`). This folder and its circuits are under CC BY-SA 4.0. |
| Citation | Li et al., 'MTOP: A Comprehensive Multilingual Task-Oriented Semantic Parsing Benchmark', EACL 2021 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 2,000 English utterances of the test split, sampled evenly across the 11 domains (alarm, calling,
event, messaging, music, news, people, recipes, reminder, timer, weather). Left out:
- messages that do not stand alone;
- duplicates and messages already in the dataset;
- messages the spell checker would change (see `../README.md`).

The rest of MTOP is not imported anywhere. The other Facebook sets (TOPv2, the multilingual set of 2019) go to
training only after any message equal to one here, up to case, spaces and punctuation, is removed.
