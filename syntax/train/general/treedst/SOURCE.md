# treedst

| Field | Value |
| --- | --- |
| Source | TreeDST (Apple), Cheng et al., 'Conversational Semantic Parsing for Dialog State Tracking', EMNLP 2020 |
| URL | https://github.com/apple/ml-tree-dst (`dataset/treedst.zip`, field `utterance` of each turn) |
| Licence | CC BY-SA 3.0 (confirmed in the README: "The TreeDST dataset is licensed under the Creative Commons Attribution-ShareAlike 3.0 Unported License."; the code is Apache 2.0). This folder and its circuits are under CC BY-SA 3.0. |
| Imported | 2026-11-29 |

93,430 messages: the user turns of the train, dev and test conversations (10 domains: flight, hotel, restaurant, calendar events, reminders, messages and others). The README says: "This dataset contains computer-generated synthetic conversation flows that has been human annotated to provide richer and more natural dialogue."

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
