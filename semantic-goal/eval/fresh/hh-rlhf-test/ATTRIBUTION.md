# hh-rlhf-test

Anthropic HH-RLHF, helpfulness data (Bai et al., 2022), revision 09be8c5bbc57cb3887f3a9732ad6aa7ec602a1fa.
[Dataset card](https://huggingface.co/datasets/Anthropic/hh-rlhf). Licence: MIT (`LICENSE`).

Files read: the test files `helpful-base/test.jsonl.gz`, `helpful-online/test.jsonl.gz`,
`helpful-rejection-sampled/test.jsonl.gz` (only helpful-base train had been used before, in
`syntax/train/general/real-text-qa/` and `real-text-units/`; every text equal or near to it is left out). The human
turns of the `chosen` transcript; one per conversation, the earlier human turns are the context. `source_id` =
`<file>/test/<line number from 0>#<human turn number>`. Selection and filtering are local adaptations (`../README.md`).
