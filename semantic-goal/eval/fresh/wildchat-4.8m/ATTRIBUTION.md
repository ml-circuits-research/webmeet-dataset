# wildchat-4.8m

WildChat-4.8M by Zhao et al., Allen Institute for AI (2025), revision c827c6df8fcf008219ffaffa4d1dd77491099367.
[Dataset card](https://huggingface.co/datasets/allenai/WildChat-4.8M). Licence: ODC-BY 1.0 (`LICENSE`).

Files read: `data/train-00070-of-00086.parquet` (conversations of 2025-04-22/23, SHA-256 456dcd23…) and
`data/train-00085-of-00086.parquet` (2025-07, SHA-256 898fd913…), both after the end of WildChat-1M (April 2024).
Kept: conversations marked English, not toxic, not redacted. One user turn per conversation; the earlier user turns of
the same conversation are the context. `source_id` = `<conversation_hash>#<user turn number>`. Texts are the users'
own wording and layout. Selection and filtering are local adaptations (`../README.md`).
