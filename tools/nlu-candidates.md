# NLU candidates for a held-out `syntax/eval/nlu/` test set

Research of 2026-11-29 (web only: nothing was downloaded or run). Goal: English user requests and commands to an assistant, under a permissive licence (CC0, CC BY, CC BY-SA, MIT, Apache-2.0), to import as a **held-out** test set (one message per row) that a language-model judge formalizes and that is **never trained on**.

Already imported for training (excluded here): CLINC150, Schema-Guided Dialogue (SGD), SNIPS (NLU benchmark and built-in intents). See `syntax/train/general/*/SOURCE.md`.

## Summary table

| Dataset | Licence (as stated by the source) | English user messages | Domains | Fit to our messages | Verdict |
| --- | --- | --- | --- | --- | --- |
| MASSIVE (Amazon), en-US | CC BY 4.0 | 16,521 (train 11,514, dev 2,033, test 2,974) | 18 home-assistant scenarios, 60 intents | high: single-turn commands and questions | **held-out** |
| SLURP (text) | CC BY 4.0 (text only; audio CC BY-NC) | about 17,000 distinct sentences | same 18 scenarios | high | same text family as MASSIVE: do not use beside it |
| HWU64 / NLU-Evaluation-Data | CC BY 4.0 | 25,716 rows | 21 scenarios, 64 intents | high | same text family as MASSIVE: do not use beside it |
| PRESTO (Google), English | CC BY 4.0 | 95,671 examples (last user turn of each) | 34 intents: lists, notes, messages, calls, shopping, rides, bills, fitness, photos | high: realistic, 29% with user revisions, 18% with disfluencies | **held-out** (slice) and training (rest) |
| SMCalFlow 1.0 (Microsoft) | CC BY-SA 4.0 (data); MIT (code) | about 133,800 train + 14,800 valid turns (test not released) | calendar events, weather, places, people | very high for calendar | **held-out** (slice) and training (rest) |
| Banking77 (PolyAI) | CC BY 4.0 | 13,083 | banking, 77 intents | medium: customer questions, fine-grained | **held-out** (slice) |
| MTOP (Facebook), English | CC BY-SA 4.0 per secondary sources only (see notes) | 22,288 | alarm, calling, event, messaging, music, news, people, recipes, reminder, timer, weather | high | **held-out** (slice), after the licence is read in the zip |
| MagicBrush (OSU) | CC BY 4.0 | 10,388 edit turns (train 8,807, dev 528, test 1,053) | image editing instructions written by crowd workers | very high for drawing | **held-out** (slice) |
| nvBench (Tsinghua) | MIT | 25,750 (NL, chart) pairs, several phrasings each | chart requests over database tables | high for diagrams, but phrasings are synthesized from Spider questions | **held-out** (small slice) |
| Taskmaster-1 / 2 / 3 / 4 (Google) | CC BY 4.0 (each folder's README) | 13,215 / 17,289 / 23,789 / 6,500 dialogues | pizza, auto repair, rides, movies, coffee, restaurants; restaurants, food, movies, hotels, flights, music, sports; movie tickets; coffee | medium: many short context turns ("yes", "two please") | small held-out slice from TM-1; rest to training |
| TOPv2 (Facebook) | CC BY-SA per secondary sources only (see notes) | 180,542 | alarm, event, messaging, music, navigation, reminder, timer, weather | high | training |
| TOP (Facebook, 2018) | not confirmed; TOPv2 includes its navigation and event domains | 44,783 | navigation, events | high | covered by TOPv2 |
| Facebook multilingual task-oriented (Schuster et al. 2019), English | not confirmed (licence file inside the release) | 43,323 | alarm, reminder, weather | high, but narrow | training, after the licence is read |
| MultiWOZ (2.1/2.2) | MIT | about 71,000 user turns in 10,438 dialogues | restaurant, hotel, attraction, taxi, train, hospital, police | medium: context-dependent turns | training |
| TreeDST (Apple) | CC BY-SA 3.0 | 27,280 conversations | 10 domains sharing person, time, location (incl. calendar-like tasks) | medium-high | training |
| NLU++ (PolyAI) | CC BY 4.0 (repository LICENSE) | 3,080 (banking 2,071, hotels 1,009) | banking, hotels | medium | training |
| OpenAssistant oasst1 | Apache-2.0 | about 88,800 messages, all languages; English prompter messages a subset | open questions and tasks | low-medium: long, chat-style | optional training (questions) |
| databricks-dolly-15k | CC BY-SA 3.0 | 15,011 instructions | QA, brainstorming, summarisation, writing | low-medium | optional training (questions) |
| Home Assistant intents | CC BY 4.0 | templates; test sentences in `tests/en` | smart home | low: template expansions | not recommended |
| Android in the Wild | not stated on the page | 30,378 unique instructions | phone app tasks | medium | not recommended (licence unclear, TFRecords with screenshots) |
| STOP (Meta) | **not permissive**: "STOP Dataset License Agreement", "a limited, non-exclusive, non-transferable, non-sublicensable license" | 200k+ audio | TOPv2 domains | n/a | excluded |
| ATIS | **not permissive**: LDC catalogue, "LDC User Agreement for Non-Members", fee | about 5,000 | flights | n/a | excluded |
| Fluent Speech Commands | **not permissive**: released for academic research only | 248 distinct phrases | smart home | n/a | excluded |
| CoDraw (Facebook) | **not permissive**: CC BY-NC 4.0 | about 10,000 dialogues | clip-art drawing | would fit drawing | excluded |
| MetaLWOz (Microsoft) | **not permissive**: Microsoft Research Data License Agreement | 40,203 dialogues, 51 domains | many assistant domains | would fit | excluded |
| Frames (Maluuba) | click-through agreement on the Microsoft download page, not a CC/OSS licence | 1,369 dialogues | travel | n/a | excluded |
| KVRET / Stanford multi-domain | no licence found (citation request only) | 3,031 dialogues | calendar, weather, navigation | would fit | excluded until a licence is found |
| DocEdit (Adobe) | **not permissive**: "Adobe Research DocEdit Dataset License, Version 1.0" | about 28,000 edit requests (partial release) | document editing | would fit documents | excluded |

## Licence evidence

| Dataset | Evidence |
| --- | --- |
| MASSIVE | `NOTICE.md`: "The MASSIVE dataset is licensed under CC BY 4.0, Copyright Amazon.com Inc. or its affiliates." and "SLURP text is licensed under CC BY 4.0". Code: Apache 2.0 (`LICENSE.txt`). https://github.com/alexa/massive/blob/main/NOTICE.md ; dataset card https://huggingface.co/datasets/AmazonScience/massive ("cc-by-4.0") |
| SLURP | README: "Textual data (whatever is distributed via this repository) is released on CC BY 4.0"; "Audio data ... is released on CC BY-NC 4.0". https://github.com/pswietojanski/slurp |
| HWU64 | README: "All data are released under the Creative Commons Attribution 4.0 International License (CC BY 4.0)." https://github.com/xliuhw/NLU-Evaluation-Data |
| Banking77, NLU++ | README: "The datasets shared on this repository are licensed under the license found in the LICENSE file."; `LICENSE` title: "Attribution 4.0 International". https://github.com/PolyAI-LDN/task-specific-datasets/blob/master/LICENSE |
| PRESTO | README: "PRESTO is licensed under CC BY 4.0". https://github.com/google-research-datasets/presto |
| SMCalFlow | README: "The dataset is distributed under the CC BY-SA 4.0 license." https://github.com/microsoft/task_oriented_dialogue_as_dataflow_synthesis |
| MagicBrush | Dataset card: "This work is licensed under a Creative Commons Attribution 4.0 International License." https://huggingface.co/datasets/osunlp/MagicBrush |
| nvBench | README: "nvBench is available under the MIT license." https://github.com/TsinghuaDatabaseGroup/nvBench |
| Taskmaster 1-4 | each folder README: "made available under the Creative Commons Attribution 4.0 License". https://github.com/google-research-datasets/Taskmaster (TM-1-2019, TM-2-2020, TM-3-2020, TM-4-2024) |
| MultiWOZ | `LICENSE`: "The MIT License (MIT)", "Copyright (c) 2019 Paweł Budzianowski". https://github.com/budzianowski/multiwoz/blob/master/LICENSE |
| TreeDST | README: "The TreeDST dataset is licensed under the Creative Commons Attribution-ShareAlike 3.0 Unported License." https://github.com/apple/ml-tree-dst |
| oasst1 | Dataset card licence field "apache-2.0". https://huggingface.co/datasets/OpenAssistant/oasst1 |
| Dolly 15k | Dataset card licence field "cc-by-sa-3.0". https://huggingface.co/datasets/databricks/databricks-dolly-15k |
| MTOP | Paper: "We release the dataset at https://fb.me/mtop_dataset" (no licence named). Hugging Face mirror card (tasksource/mtop): "cc-by-sa-4.0". **Primary licence file is inside `mtop.zip`; read it before import.** |
| TOPv2 | Meta blog names the download only; Papers with Code and later papers list CC BY-SA. **Primary licence file is inside `TOPv2_Dataset.zip`; read it before import.** |
| STOP | https://dl.fbaipublicfiles.com/stop/LICENSE.txt: "STOP Dataset License Agreement"; purpose-limited; no redistribution except up to ten audio clips per publication. |

## Overlaps

| Overlap | What to do |
| --- | --- |
| MASSIVE = SLURP text (localised, filtered) = HWU64 text | The SLURP paper: "we collected textual data by prompting Mechanical Turk workers ... This data ... released as a text-only NLU benchmark (Liu et al., 2019)" (that is HWU64); MASSIVE "was created by localizing the SLURP dataset". One family: if MASSIVE is held out, neither SLURP nor HWU64 may go to training. |
| TOP ⊂ TOPv2; STOP re-records TOPv2-style domains; MTOP and the 2019 multilingual set share alarm/reminder/weather domains with TOPv2 | Treat all Facebook sets as one family: hold out from one (MTOP), train on the others only after exact and near-duplicate removal against the held-out rows. |
| CLINC150, SGD, SNIPS (training) | No shared source with any candidate. Short generic messages ("what time is it", "set an alarm for 7 am") will still repeat by chance: drop held-out rows whose normalised text already exists in the training data. |
| Taskmaster vs SGD | Both Google, collected separately; only the movie and restaurant domains coincide. No shared text expected. |
| PRESTO, SMCalFlow, Taskmaster, MultiWOZ, TreeDST split between held-out and training | Split by whole dialogue (or whole source file), never by row, so that no dialogue sits on both sides. |

## Recommendation for `syntax/eval/nlu/` (held out, never trained on)

Target about 16,000 messages. Take rows from the sources' own test/dev splits where they exist, sample evenly across domains/intents, deduplicate, drop rows the symbolic-spell checker would change (as for the training imports), and keep only messages that stand alone (no reply that only makes sense in context, such as "yes", "the second one", "that's all, thanks").

| Source | Take | Why |
| --- | --- | --- |
| MASSIVE en-US (test + dev, then train) | 4,000 | varied single-turn assistant commands and questions in 18 scenarios (calendar, alarm, IoT, lists, music, email, weather, transport, QA) |
| PRESTO English (last user turn) | 3,000, of which about 600 with revisions or disfluencies | realistic phrasing, lists, notes, messages, shopping; revisions ("add milk, no, oat milk") test the formalizers |
| SMCalFlow (valid, then train) | 2,500 | calendar requests, our closest area |
| MTOP English (test) | 2,000 | reminders, events, messaging, timers; only after its licence is read in the zip, otherwise take 1,000 more from MASSIVE and PRESTO |
| MagicBrush (test + dev, then train) | 1,500 | crowd-written edit instructions ("put a hat on the dog", "change the sky to sunset"), our closest real data for drawing |
| Banking77 (test) | 1,500 | banking questions and requests, a register CLINC covers only lightly |
| nvBench | 1,000 | chart requests ("show a bar chart of ... sorted by ..."), the only permissive real-ish data for diagrams; mark as synthesized phrasing |
| Taskmaster-1 self-dialogs (user turns of at least 5 words) | 500 | ordering and booking requests in free conversational style |

Gap: no permissive real corpus covers document editing or diagram editing commands (DocEdit and CoDraw exist but are not permissive). These areas stay covered only by webmeet's own messages and the generated placeholders.

## Permissive sets that could go to training instead

Only from families not used in `syntax/eval/nlu/`, or the dialogue-disjoint remainder of a family used there:

| Source | Licence | Note |
| --- | --- | --- |
| TOPv2 (all 8 domains) | CC BY-SA (confirm in zip) | large, varied assistant commands; deduplicate against MTOP rows in `syntax/eval/nlu/` |
| Facebook multilingual 2019, English | confirm in zip | alarm, reminder, weather |
| PRESTO remainder | CC BY 4.0 | about 90,000 more user turns |
| SMCalFlow remainder | CC BY-SA 4.0 | calendar; share-alike applies to derived circuits, as for SGD |
| Taskmaster-1/2/3/4 remainder | CC BY 4.0 | conversational requests |
| MultiWOZ | MIT | travel dialogues |
| TreeDST | CC BY-SA 3.0 | multi-domain assistant dialogues |
| NLU++ | CC BY 4.0 | banking, hotels |
| MagicBrush remainder | CC BY 4.0 | drawing-like edits |
| oasst1 (English prompter turns), Dolly 15k | Apache-2.0, CC BY-SA 3.0 | open questions and tasks; long, use as a small slice |

Not for training: SLURP and HWU64 (same text as MASSIVE in `syntax/eval/nlu/`).

## Download URLs (data files only)

| Source | URL |
| --- | --- |
| MASSIVE | https://amazon-massive-nlu-dataset.s3.amazonaws.com/amazon-massive-dataset-1.0.tar.gz (all languages; use `data/en-US.jsonl`, field `utt`, `partition`) or https://huggingface.co/datasets/AmazonScience/massive |
| PRESTO | https://storage.googleapis.com/gresearch/presto/presto_v1.zip (JSONL; filter English; the target is the last user turn) |
| SMCalFlow | https://github.com/microsoft/task_oriented_dialogue_as_dataflow_synthesis/tree/master/datasets (`smcalflow.full.data.tgz`; user utterances per turn) |
| MTOP | https://dl.fbaipublicfiles.com/mtop/mtop.zip (from https://fb.me/mtop_dataset; `en/` TSV files) |
| TOPv2 | https://dl.fbaipublicfiles.com/topv2/TOPv2_Dataset.zip (from https://fb.me/TOPv2Dataset; TSV with domain, utterance, parse) |
| Facebook multilingual 2019 | https://fb.me/multilingual_task_oriented_data |
| Banking77 | https://github.com/PolyAI-LDN/task-specific-datasets/tree/master/banking_data (`train.csv`, `test.csv`) |
| NLU++ | https://github.com/PolyAI-LDN/task-specific-datasets/tree/master/nlupp (JSON folds) |
| MagicBrush | https://huggingface.co/datasets/osunlp/MagicBrush (parquet with images; read only the `instruction` column, e.g. through the datasets-server rows API, to avoid gigabytes of images) |
| nvBench | https://github.com/TsinghuaDatabaseGroup/nvBench (`NVBench.json`, field `nl_queries`) |
| Taskmaster | https://github.com/google-research-datasets/Taskmaster (`TM-1-2019/self-dialogs.json`, `woz-dialogs.json`; `TM-2-2020/data/*.json`; `TM-3-2020/data/*.json`; `TM-4-2024/data/data.json`) |
| MultiWOZ | https://github.com/budzianowski/multiwoz/tree/master/data (MultiWOZ_2.2) |
| TreeDST | https://github.com/apple/ml-tree-dst/tree/main/dataset |
| HWU64 (not to be used beside MASSIVE) | https://github.com/xliuhw/NLU-Evaluation-Data (`AnnotatedData/`, semicolon-separated CSV) |
| SLURP text (not to be used beside MASSIVE) | https://github.com/pswietojanski/slurp (`dataset/slurp/*.jsonl`) |

## Attribution to record in each SOURCE.md

| Source | Cite |
| --- | --- |
| MASSIVE | FitzGerald et al., 'MASSIVE: A 1M-Example Multilingual Natural Language Understanding Dataset', ACL 2023; and Bastianelli et al., 'SLURP', EMNLP 2020 |
| PRESTO | Goel et al., 'PRESTO: A Multilingual Dataset for Parsing Realistic Task-Oriented Dialogs', arXiv:2303.08954 |
| SMCalFlow | Semantic Machines et al., 'Task-Oriented Dialogue as Dataflow Synthesis', TACL 2020 (CC BY-SA 4.0: derived circuits share alike) |
| MTOP | Li et al., 'MTOP', EACL 2021 |
| Banking77 | Casanueva et al., 'Efficient Intent Detection with Dual Sentence Encoders', NLP4ConvAI 2020 |
| MagicBrush | Zhang et al., 'MagicBrush: A Manually Annotated Dataset for Instruction-Guided Image Editing', NeurIPS 2023 |
| nvBench | Luo et al., 'Synthesizing Natural Language to Visualization (NL2VIS) Benchmarks from NL2SQL Benchmarks', SIGMOD 2021 |
| Taskmaster | Byrne et al., 'Taskmaster-1', EMNLP 2019 |
