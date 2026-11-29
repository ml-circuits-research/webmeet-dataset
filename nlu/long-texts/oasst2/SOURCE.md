# oasst2 (held out)

| Field | Value |
| --- | --- |
| Source | OpenAssistant Conversations, release 2 (oasst2) |
| URL | https://huggingface.co/datasets/OpenAssistant/oasst2 (`2023-11-05_oasst2_ready.messages.jsonl.gz`) |
| Licence | Apache-2.0. Dataset card (README.md of the repository): `license: apache-2.0`. |
| Citation | Köpf et al., 'OpenAssistant Conversations: Democratizing Large Language Model Alignment', NeurIPS 2023 Datasets and Benchmarks |
| Imported | 2026-11-29, held out (never trained on) |

10 rows: 10 paragraphs. Words per row: median 127, 90th percentile 267, longest 267; 1,287 words in all. Kinds: request 6, request-followup 4.

What was taken: Messages written by people to an assistant (role `prompter`): the first message of a conversation and follow-ups, English, reviewed (`review_result` true), not deleted, not synthetic, flagged by no reviewer as personal information, spam, inappropriate, hateful or sexual, toxicity at most 0.4. Left out: messages with an e-mail address or a phone number, lists, code, links. Kinds: `request` (first message), `request-followup` (a later message; it may refer to the assistant's previous answer, which is not included). A conversation tree is on one side only.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
