# Semantic-goal annotation on Google Colab

This folder: a notebook that writes semantic-goal circuits for 1,000 held-out real user turns with the project's local
model (Qwen4-35B-A3B, Q4_K_M GGUF, under llama.cpp), run by hand on Colab Pro. The CSV it returns is an extra
evaluation: `soplang-nlu` checks every circuit with its checker, compares it with the rules' output and judges it.
Kind: How-to.

**Temporary folder.** Once the returned CSV is imported (soplang-nlu `tests/benchmark/semantic-goal/import-colab.mjs`)
and its accepted circuits stand in `semantic-goal/eval/`, this folder moves to `legacy/semantic-goal-colab/`.

## What is here

| File | What it is |
| --- | --- |
| `annotate.ipynb` | The notebook. Run all; it builds llama.cpp, downloads the model, starts a local server, annotates, checkpoints and downloads the result. |
| `rows.csv` | The 1,000 input rows: `id`, `text` (the user turn), `context` (earlier turns of the same conversation, messages separated by an empty line; empty for a first turn), `source`, `source_id`, `kind`. |
| `prompt.txt` | The instructions sent before every row: the rules of the form, the settled cases, the schema keys in order, 12 seed rows and 9 composed examples, the answer format. |
| `schema.json` | The goal types and keys of `soplang-nlu/schemas/semantic-goal/schema.sop`, for the notebook's form check (a port of the project's `checkForm`). |
| `build.json` | How the rows and the prompt were made: seed, pool counts, rows left out, counts drawn, SHA-256 of `rows.csv`, `prompt.txt` and `schema.json`. |

## How to run

1. Open the notebook in Colab, either way:
   - from GitHub: https://colab.research.google.com/github/ml-circuits-research/webmeet-dataset/blob/main/semantic-goal/colab/annotate.ipynb
     (the repository is public; the notebook then fetches `rows.csv`, `prompt.txt` and `schema.json` from GitHub by itself,
     once this folder is pushed to `main`);
   - or File → Upload notebook, and upload `rows.csv`, `prompt.txt` and `schema.json` to `/content/` (Files panel on the left). If
     the notebook finds neither, it shows a file picker.
2. Runtime → Change runtime type → GPU: **L4**, **A100** or **H100**. High-RAM if offered (it helps the L4).
3. Optional: set `USE_DRIVE = True` in the first code cell to keep the checkpoint in `MyDrive/semantic-goal-annotate/`.
   With it, a new session after a disconnect continues where the last one stopped.
4. Runtime → Run all. The last cell downloads `semantic-goal-colab.csv` and `run-info.json`.
5. If the session disconnects: open the notebook again and Run all. Done rows are kept (in the session folder while it
   lives, in Drive with `USE_DRIVE`); only the rest is sent again. The build and the download are repeated in a new
   session.

No token is needed: the model repository is public. If Hugging Face ever asks for one, add a Colab secret `HF_TOKEN`
(key icon on the left); the notebook reads it from there. Only a server on 127.0.0.1 inside the Colab machine is used:
no tunnel, no proxy, no port opened to the outside.

## Time and GPU

| GPU | Slots x context per slot | Setup (build + download + load) | Annotation of 1,000 rows (estimate) |
| --- | --- | --- | --- |
| H100 80 GB | 32 x 32,768 | 15-25 min | 15-30 min |
| A100 80 GB | 32 x 32,768 | 15-25 min | 20-40 min |
| A100 40 GB | 16 x 32,768 | 15-25 min | 30-60 min (if the model fits whole; more if `--fit` moves weights to the CPU) |
| L4 24 GB | 8 x 32,768 | 20-30 min | 2-5 hours |

These are estimates, not measurements on those GPUs. Their basis: in the local test (below) a row took about 1.9
requests (the second one sends back the form checker's findings), about 11,000 prompt tokens per request (the fixed
prompt of about 10,500 tokens is reused from a slot's cache, so only the row is new) and about 620 generated tokens per
row, so about 620,000 generated tokens for 1,000 rows; the rest is the expected batched generation speed of a 3B-active
mixture-of-experts model at Q4 on each GPU.

The notebook prints rows per minute and the time left while it runs. The model does not fit whole into an L4's 24 GB:
llama.cpp's `--fit` places some expert weights in CPU memory, so it runs, but slower. If the server cannot start, the
notebook tries again with half the slots, then without the MTP head.

## What to send back

`semantic-goal-colab.csv` and `run-info.json`. Columns of the CSV:

| Column | Contents |
| --- | --- |
| `id` | The row's id in `rows.csv` (the first 16 hex digits of the SHA-256 of context + NUL + input) |
| `text` | The user turn, as in `rows.csv` |
| `sop` | The goal circuits of the turn, one per goal, separated by an empty line |
| `goals_json` | The same circuits as a JSON list (exact; read this one when an attachment holds an empty line) |
| `notes` | The model's optional short note (a doubt, a reference outside the text) |
| `n_goals`, `status`, `attempts` | Number of goals; `ok` or `no-answer`; 1, or 2 when the first answer held no readable JSON or failed the form check |
| `form_findings` | What the notebook's form check still finds in the kept circuits (JSON list; `[]` = all circuits pass) |
| `normalized`, `raw_goals_json` | Mechanical repairs of the writing made before the check (`key-order`: keys put in schema order; `line-break-in-value`: a raw line break inside a quoted value written as `\n`), and then the model's own circuits as it wrote them |
| `model_file`, `llama_cpp_commit`, `gpu` | Model and MTP head used, llama.cpp commit, GPU |
| `seconds`, `prompt_tokens`, `completion_tokens` | Time and tokens of the row |
| `prompt_sha256`, `finished_at`, `raw_answer` | SHA-256 of `prompt.txt`; time; the raw answer when there was no readable one |

On our side: `node tests/benchmark/semantic-goal/import-colab.mjs <semantic-goal-colab.csv> --out <checked.jsonl>` in
`soplang-nlu` checks every circuit with the semantic-goal checker and reports the parse rate; judging follows.

## Local test of the prompt (2026-12-07)

Before the notebook was written, its annotation code (the same cell, run outside Colab) was tried on rows of
`rows.csv` against the project's local Qwen server (same model and llama.cpp commit, through the local scheduler,
16 slots shared with other work), and the result checked with `import-colab.mjs`:

| Version of the prompt and code | Rows | Rows whose every goal passes the form check | Goals that pass it | Rows the full checker accepts |
| --- | ---: | ---: | ---: | ---: |
| The writer head as it is, one call per row | 10 | 0 | 3 of 16 | 0 |
| + form checklist, + one send-back with the findings | same 10 | 4 | 28 of 41 | 1 |
| + keys put in schema order, line breaks in values escaped | same 10 | 5 | 34 of 40 | 1 |
| + checklist items on copies of linked goals and on full type names (final) | 10 other rows | **8** | **11 of 13** | 3 |

The last line is the final prompt on 10 rows it was not tuned on (3 short, 3 medium, 2 long, 2 with context), with
the server's response cache off. Remaining form errors: a copy of a linked goal written twice in the same circuit
(`duplicate-id`), a value of two words without quotes. The full checker is stricter (every content word of the input
in some goal, every grammar word accounted for): most findings are content words left out of long turns. Whether the
circuits are right is for the judge to say; the checker only shows that they are well formed.

## The model and the settings

| Part | Value |
| --- | --- |
| Model | https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF, `Qwen4-35B-A3B-Q4_K_M-0000{1,2,3}-of-00003.gguf` (32.9 GB), Apache-2.0; MTP head `mtp-Qwen4-35B-A3B-Q4_0.gguf` (1.1 GB) for speculative decoding |
| llama.cpp | https://github.com/ggml-org/llama.cpp at commit `1579b02545274244eb159d204218d8dfab37baf0` (tag `v1.1.1`), built with `-DGGML_CUDA=ON -DLLAMA_CURL=OFF`, target `llama-server` only, for the GPU's own architecture |
| Server | as `soplang-nlu/tools/local-llm.sh`: `--flash-attn on --cache-ram 0 --ctx-checkpoints 8 --metrics --no-webui --jinja --alias qwen4-35b-a3b`, MTP `--spec-type draft-mtp --spec-draft-n-max 3`, host 127.0.0.1 |
| Request | as the project's writer and judge: `/v1/chat/completions`, one user message, `temperature` 0, `reasoning_effort` `none` (thinking off), `max_tokens` 8192; an answer with no readable JSON is asked once more with temperature 0.3; an answer whose circuits fail the form check is sent back once with the findings, as `write-goals.mjs` does |
| Prompt | `prompt.txt` followed by the row as one JSON line `{"n":1,"context":…,"input":…}`; the answer is one JSON line `{"n":1,"goals":[…],"notes":…}` |

The prompt is the head of `soplang-nlu/tests/benchmark/semantic-goal/write-goals.mjs` (the writer of the training rows),
with one row per request, an optional `notes` field, and a form checklist before the rows: the mistakes the model
made in a first local test (several goals in one string, lines starting with `$`, an id written twice, keys out of
order, values of several words, raw line breaks in a value), each a rule already stated in the form, and the rule on
references outside the text. Its examples are
the 12 seed rows that writer uses (`semantic-goal/examples/0001.csv`) and its 9 composed examples
(`writer-examples.jsonl`); no evaluation row is among them.

## The rows: evaluation only

Every row is a held-out real user turn, **for evaluation only, never for training**. They come from the pool of the
official semantic-goal benchmark (`soplang-nlu/tests/benchmark/semantic-goal/run-official.mjs`), which is:

- the rows of `semantic-goal/eval/` with origin `real-pending-eval` (held-out real sessions: oasst2 with earlier turns, WildChat, GSM8K);
- the 1,600 eval-only real turns of the syntax official benchmark v4 (`syntax/eval/real-turns/sample.jsonl`,
  the pool of `tests/benchmark/syntax/official/run-v4.mjs`): WildChat, MT-Bench, IFEval, IFEval-transfer, oasst2,
  GSM8K; ARC left out (share-alike licence) and the fixtures; an MT-Bench second turn has its first turn as context.

Left out as in that benchmark: texts with a credential or contact details (6), and any input that is also an input of
the training side or the examples (`semantic-goal/train/` with its sentence rows, `semantic-goal/examples/`; none
was). The pool has 1,779 rows; it is the pool of `run-official.mjs` (its 100 rows of
origin `benchmark-1` are texts of these same sources, 84 of them are drawn here and have written, judged labels to compare
with). Each run of the official benchmark draws a fresh 10% of the same pool, so its draws and these 1,000 rows
overlap; both are evaluation only, and a circuit accepted here may later be reused by that benchmark as an accepted
circuit of the row.

Draw (`soplang-nlu/tests/benchmark/semantic-goal/colab-prepare.mjs`, seed **`colab-sg-2026-12-07`**): every row of
the pool ranked by the SHA-256 of seed + NUL + context + NUL + input; quotas by kind, a kind short of its quota leaving
the rest to the others:

| Kind | Meaning | Drawn |
| --- | --- | ---: |
| `context` | a turn with earlier turns of the same conversation | 158 (all) |
| `long` | 100 words or more | 123 (all) |
| `medium` | 20 to 99 words | 419 |
| `short` | under 20 words | 300 |

By source: WildChat 306, oasst2 240, MT-Bench 124, IFEval-transfer 131, IFEval 106, GSM8K 93. To make the same files
again: `node tests/benchmark/semantic-goal/colab-prepare.mjs` in `soplang-nlu` (same seed by default); `build.json`
holds the SHA-256 of both files.

Licences of the texts: those of their sources, as in `semantic-goal/eval/*/ATTRIBUTION.md` and
`syntax/eval/real-turns/sources/` (WildChat ODC-BY 1.0, oasst2 Apache-2.0, GSM8K MIT,
IFEval Apache-2.0, MT-Bench Apache-2.0). No share-alike source is among the rows (ARC left out).
