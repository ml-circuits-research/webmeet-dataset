# magicbrush (held out)

| Field | Value |
| --- | --- |
| Source | MagicBrush (OSU NLP Group) |
| URL | https://huggingface.co/datasets/osunlp/MagicBrush (column `instruction` only, read through the datasets-server rows API by `tools/nlu-import/fetch-magicbrush.py`, so that none of the images was downloaded) |
| Licence | CC BY 4.0. Dataset card: `license: cc-by-4.0`, and "This work is licensed under a Creative Commons Attribution 4.0 International License." |
| Citation | Zhang et al., 'MagicBrush: A Manually Annotated Dataset for Instruction-Guided Image Editing', NeurIPS 2023 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 1,500 crowd-written image-editing instructions ("put a hat on the dog"). 1,293 come from the test
and dev splits, which held no more after the filters. The other 207 come from the train split. Sampling was even
across the first word of the instruction.

Left out:
- 220 test and dev instructions already in the dataset (webmeet's MagicBrush-style rows);
- messages that do not stand alone;
- duplicates;
- messages the spell checker would change (see `../README.md`).

Training (`syntax/train/general/magicbrush/`) leaves out every editing session (image) that has an instruction here.
