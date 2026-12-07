# webmeet-dataset

Messages typed to an application, each with a circuit in the SOP Lang notation that says how the sentence is built
(the `syntax` schema of [soplang-nlu](https://github.com/ml-circuits-research/soplang-nlu)). The readers of soplang-nlu
(spaCy, rVSS, brainVSS) are trained and measured on it. One row is one message with its circuit; a file holds at most
100 messages.

## What is here (message counts updated 2026-12-02)

| Folder | Contents |
| --- | --- |
| `syntactic/drawing`, `diagram`, `document`, `calendar` | **The WebMeet messages**: 179,584 messages typed in the four tabs of the WebMeet app, 179,410 with a syntactic circuit. Every label was read or written by a judge, or is an agreement of readers from different sources. |
| `syntactic/general/` | **The general training set**: 969,486 messages of public corpora with permissive licences and generated messages, in 22 folders (Taskmaster, SGD, TOPv2, TreeDST, SMCalFlow, MultiWOZ, PRESTO, CLINC150, SNIPS, MagicBrush, nvBench chart requests, Banking77, MASSIVE, long texts and others), all but 39 labelled. `nvbench-train/` (2,991 chart requests labelled by Codex, added 2026-12-01), `banking77-train/` (9,574 bank customer messages) and `massive-train/` (8,758 spoken assistant requests), both labelled by Codex and added 2026-12-02, have a `README.md`. The [syntax gap import](syntactic/general/gaps-2026-12-02/README.md) adds 1,855 self-checked examples with row-level source licences. The [real segments](syntactic/general/real-segments/README.md) (added 2026-12-04, growing) hold sentences and list items of real user turns (WildChat, oasst2, GSM8K) labelled by agreement of spaCy and rVSS or by a judge's verdict. Each folder has a `SOURCE.md` (`README.md` for the long texts) with the origin, the licence and the counts. About 40% of the labels are judged or agreed; the rest are provisional (see the next table). |
| `nlu/` | **Held out, never trained on**: 16,000 messages of eight public corpora (MASSIVE, PRESTO, SMCalFlow, MTOP, Banking77, MagicBrush, nvBench, Taskmaster-1) and 263 long texts (`nlu/long-texts/`: paragraphs and whole documents). Their circuits are written by Codex and checked by a second Codex pass; no reader of soplang-nlu writes labels here. **The official benchmark** draws a fresh 10% of this folder at every run. Details: `nlu/README.md`. |
| `rephrasing/` | **Clause cuts for the tiny cutter** (added 2026-12-05): 29,309 real texts (long segments of real turns, short training messages) cut into clause pieces with joints and attachments, and standalone forms of pieces; written by Qwen4 and DeepSeek Flash, checked by code only. Details: [rephrasing/README.md](rephrasing/README.md). |
| `legacy/semantic/` | **Legacy**: the WebMeet messages with their semantic circuits (`w.request` and related worlds), the first layer of this dataset, not worked on now. The four tab folders of `syntactic/` mirror it: same paths, same messages, same order. Details: [legacy/semantic/README.md](legacy/semantic/README.md). |
| `annotations/syntax/v1/` | What the judges decided: `judged/` (every circuit a judge read, with the verdict and the reason, and every circuit a judge wrote), `verified/` (labels accepted by a verifier's score), `provisional/` (how provisional labels are chosen; their provenance files stay local), `reference/`. |
| `colab/` | Notebooks the owner runs by hand on Google Colab. `colab/semantic-goal-annotate/`: 1,000 held-out real user turns (evaluation only) annotated with semantic-goal circuits by the project's local model (Qwen4-35B-A3B) on a Colab GPU; see its README. |
| `tools/` | Checkers and import tools: `layers.mjs check` (the mirror, the 100-message limit, every text unique), `import-general.mjs`, `nlu-import/`, `long-texts/`, and the tools of the legacy layer (`check.mjs`, `review.mjs`). |
| `imported/` | Local downloads and work files of the imports; not in git. |

In all, `syntactic/` holds 1,149,070 messages (179,584 of WebMeet and 969,486 general) and `nlu/` holds 16,263.

## The columns

Files of `syntactic/` and `nlu/` have the columns `text,sop,source,accepted_by`. A message may have up to three
acceptable circuits; a file where some row has more than one also has `sop2,source2,accepted_by2,sop3,source3,accepted_by3`.
A reader is right on a message when it writes any of them. Details: `syntactic/README.md`.

`accepted_by` says how far a label can be trusted:

| Value | Meaning |
| --- | --- |
| `judge` | A judge (a large language model with the judges' rules, or a person) read a reader's circuit and accepted it. |
| `written` | A judge wrote the circuit, because no reader's circuit was acceptable. |
| `codex` | Codex wrote the circuit; a second pass checked it (all of `nlu/`, part of `general/`). |
| `agreement` | Readers that read the message from different sources wrote the same circuit, and, in `general/`, a verifier's score is above a threshold checked on a judged sample. No judge read it. |
| `pick` | **Provisional** (only in `general/`): the circuit spaCy and rVSS agree on, or else the one with the higher verifier score. No judge read it; about 88% are acceptable on a judged sample of 300. A judge's verdict replaces it when it arrives. Train with a lower weight. |
| `plausible` | One reader wrote it and nobody checked it yet. |
| empty | No circuit yet. |

Labels in `general/` by acceptance on 2026-11-30: pick 564,050; judge 153,753; written 93,027; agreement 87,422;
codex 47,394; plausible 623. Judging of the picks continues, lowest verifier score first.

## Rules of the dataset

1. A circuit formalises what the message says, not what would make sense.
2. A message appears once in `syntactic/`; `nlu/` shares no message (and no dialogue) with it.
3. `nlu/` is never used for training or for tuning a reader.
4. Only corpora with permissive licences are imported; each folder's `SOURCE.md` names the licence.
5. The labels live only in these CSV files; `annotations/` keeps the judges' decisions that explain them.

## The general set and its imports

Since 2026-11-28 the syntactic layer is meant to be general, not only webmeet's: `syntactic/general/<name>/` holds
messages of public corpora and generated messages, in files of at most 100 messages, with no semantic file
(`node tools/import-general.mjs <name> <messages.txt> --source <tag>` adds them, leaving out any text already in
`syntactic/`; each folder's `SOURCE.md` says where the messages come from and under which licence). The semantic
layer stays specific to webmeet. `node tools/layers.mjs check` checks both: the mirror outside `general/`, files of
at most 100 messages in `general/`, and every text of `syntactic/` unique.

On 2026-11-29 the owner added more varied public corpora with permissive licences, and the parts of the earlier corpora
left out of the first imports, in full (`tools/nlu-import/extract.py` reads the downloads, `tools/nlu-import/select.mjs
training` chooses): PRESTO, SMCalFlow, Taskmaster 1-4, MultiWOZ, TreeDST, TOPv2, the Facebook multilingual set of
2019, NLU++, MagicBrush, the generated messages of `imported/_generate/`, and the rest of CLINC150, SGD and SNIPS. The
held-out messages of `nlu/` and their dialogues are left out of all of them; SLURP and HWU64 are never imported,
because they share text with MASSIVE, which is held out. Each folder's `SOURCE.md` gives its licence and counts.

## Licence

MIT (see `LICENSE`) for this repository's own work; the imported corpora keep their licences, named in each
`SOURCE.md`.
