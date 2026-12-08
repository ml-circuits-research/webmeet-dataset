# arena-140k

Arena Human Preference 140k by LMArena (2025), revision 6322995ab34d7c2693e3f47dd13fa5caa0789a74.
[Dataset card](https://huggingface.co/datasets/lmarena-ai/arena-human-preference-140k). The card says: "User prompts
are licensed under CC-BY-4.0, and model outputs are governed by the terms of use set by the respective model
providers." Only user prompts are used here (input and context); no model output. Licence of what is here: CC-BY-4.0
(`LICENSE`).

File read: `data/train-00006-of-00007.parquet` (SHA-256 1a32a1c6…). Kept: `language` en, `is_code` False, text parts
only (a conversation with an image is left out). One user turn per battle (`conversation_a`); the earlier user turns
of the same battle are the context. `source_id` = `<battle id>#<user turn number>`. Selection and filtering are local
adaptations (`../README.md`).
