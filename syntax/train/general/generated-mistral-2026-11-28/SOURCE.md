# generated-mistral-2026-11-28: generated messages (not real user data)

| Field | Value |
| --- | --- |
| Source | written on 2026-11-28 by Mistral models through the `vibe` CLI (`mistral-medium-latest` from `imported/_generate/template.txt`, 1,000 per topic; `mistral-large-4-0` from `template2.txt`, 250 per topic and persona) |
| Topics | 21 everyday topics (cooking, customer support, data questions, scenes and people, email, fitness, forms, games, home and shopping, homework, maps, music, finance, photo and video editing, slides, programming, robot commands, science, smart home, spreadsheets, step-by-step instructions, travel) |
| Licence | generated for this dataset (MIT, as the repository) |
| Imported | 2026-11-29 |

18,331 messages. Treat them as placeholders until real messages of the same kinds are found.

Quality filter, from the 22,792 lines of `imported/_generate/<topic>/*.txt`:
- left out `imported/_generate/rejected-scripted/` (files a model made by a script, not by writing);
- left out the intermediate files of a job that ran out of time (`maps-and-navigation-batch*.txt`, `-deduped`, `-unique`);
- left out lines with list markers or code marks, and lines in quotes;
- kept messages of 2 to 60 words;
- kept one message per frame (the same words with other names or numbers);
- kept at most 25 messages per topic that open with the same four words.

Only the message texts were taken (no annotations), with whitespace collapsed. Left out: messages of fewer than 3 words or more than 600 characters, messages in another script, duplicates (also up to case, spaces and punctuation), messages already in `syntax/train/`, `legacy/` or the held-out `syntax/eval/nlu/`, and messages the symbolic-spell checker would change (spelling is a separate step; they are listed in `tools/spelling/2026-11-29-import-candidates.jsonl` for verification). Chosen by `tools/nlu-import/select.mjs training` from the files read by `tools/nlu-import/extract.py`.

The sop column is empty until a formalizer and a judge fill it (spaCy and rVSS first, then judges).
