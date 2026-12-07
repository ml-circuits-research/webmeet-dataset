# dolly-15k (long texts)

| Field | Value |
| --- | --- |
| Source | databricks-dolly-15k (Databricks) |
| URL | https://huggingface.co/datasets/databricks/databricks-dolly-15k (`databricks-dolly-15k.jsonl`) |
| Licence | CC BY-SA 3.0. Dataset card: "This dataset can be used for any purpose, whether academic or commercial, under the terms of the Creative Commons Attribution-ShareAlike 3.0 Unported License." Contexts quote Wikipedia (CC BY-SA 3.0). |
| Citation | Conover et al., 'Free Dolly: Introducing the World's First Truly Open Instruction-Tuned LLM', Databricks, 2023 |
| Imported | 2026-11-29 |

428 rows: 428 paragraphs. Words per row: median 64, 90th percentile 155, longest 386; 35,488 words in all. Kinds: answer-information_extraction 50, answer-open_qa 48, answer-general_qa 47, answer-creative_writing 45, answer-closed_qa 43, answer-classification 42, request 40, answer-brainstorming 40, answer-summarization 38, encyclopedic 35.

What was taken: Texts written by Databricks employees: long instructions (`request`), the reference contexts, mostly Wikipedia paragraphs (`encyclopedic`), and the human-written responses (`answer-<category>`: open and closed questions, brainstorming, creative writing, summaries, classification, information extraction). Sampled evenly across these kinds. One text per record.

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
