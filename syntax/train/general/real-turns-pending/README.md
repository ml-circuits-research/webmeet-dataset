# Real English turns awaiting syntax labels

25,026 complete turns are ready for the writer. Each numbered UTF-8 CSV contains at most 100 rows, with packet-local row number, text, upstream ID and group ID. Newlines and quotations belong to the text. The suffix `.csv.pending` keeps these unlabelled inputs out of the corpus readers that discover labelled `*.csv` files. No writer or training job has used this pool.

| Source | Train | REAL evaluation | Split and selection |
| --- | ---: | ---: | --- |
| WildChat-1M, ODC-BY 1.0 | 14,000 | 400 | First human turn from two pinned shards (0 and 7 of 14). Upstream provides a single partition. The first 32 bits of SHA-256 of `official-real-2\0wildchat\0<conversation_hash>`, modulo 10, reserve bucket 0 for evaluation. |
| OpenAssistant oasst2, Apache-2.0 | 5,026 | 193 | Reviewed English human prompter messages from upstream train and validation. The source ID is the message UUID, the group ID is the conversation tree. Existing opposite-side OASST tree matches are excluded. |
| GSM8K main, MIT | 6,000 | 200 | Original train/test split. Stable IDs are the split plus zero-based row offset in the pinned Parquet. Only the question is imported. |

Source notices and license texts accompany each directory. See [pinned data URLs and SHA-256 checksums](../../../../tools/real-turns/files.json). WildChat supplies chat requests, OASST adds both opening and follow-up turns, and GSM8K supplies multi-sentence questions. The two WildChat shards are a sampling frame with limited time coverage. These fixed quotas describe a challenge benchmark and a labelling pool, not production topic frequencies.

## Screening and separation

The import discarded redacted or toxic WildChat conversations and turns, checked OpenAI moderation flags and category scores, and checked the first turn's Detoxify scores. OASST required a positive review, a human prompter, and no positive spam, language-mismatch, PII, sexual-content, toxicity, violence, hate or appropriateness label. All sources went through additional contact-detail, street-address and content screens. The language gate combines upstream language, where supplied, with English word coverage. The new pool uses intact turns of 4–450 whitespace-separated words, at most 4,500 characters. Automated screening can miss oblique wording.

Selection reserves all source eval IDs and normalized eval texts before drawing train rows. It ranks eligible IDs by salted SHA-256 and deduplicates across sources. The audit compared exact UTF-8 text and NFKC case-folded sequences of letters and digits, treating punctuation and whitespace as boundaries. It checked the syntax and legacy corpus, NLU including long texts, archived structured benchmark records, the v2 joined texts and documents, and the installed brainVSS and rVSS training manifests. All six intersections were zero under both checks. [Audit counts](audit.json)

MT-Bench and IFEval are evaluation only. **CC-BY-SA sources — owner to decide** include Dolly-15k (3.0, excluded from this import) and ARC-Challenge (4.0, existing evaluation cases only). The historical dataset contains a separate older Dolly import. MMLU was omitted because ARC already supplies multiple-choice coverage and the new quotas prioritize real chat.

## Rebuild and label

From the dataset root, run the following with Python 3.12, PyArrow and the system American English dictionary, using the adjacent reader checkout and installed CPU model manifests. The v2 NLU, concat and long manifests must exist before indexing. The data files are parsed locally without loading dataset scripts.

```sh
python -I tools/real-turns/fetch.py
python -I tools/real-turns/inventory.py
python -I tools/real-turns/select.py
```

Labelling waits for the list, quotation, newline and Markdown conventions job. Once that job is complete, run from the dataset root. Outputs go to a separate work directory, one resumable writer file per packet.

```sh
set -eu
pool=syntax/train/general/real-turns-pending
work=imported/_work/real-turns-v2
writer=../soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs
for source in wildchat oasst2 gsm8k; do
  mkdir -p "$work/$source"
  for packet in "$pool/$source"/*.csv.pending; do
    name=$(basename "$packet" .csv.pending)
    node "$writer" "$packet" --model gpt-6.2-sol --effort medium --rows 20 --out "$work/$source/$name.circuits.jsonl"
  done
done
```
