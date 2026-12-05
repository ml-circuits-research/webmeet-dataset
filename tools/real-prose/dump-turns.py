"""Dump the train-side turns of WildChat, oasst2 and GSM8K for the real-prose label set (2026-12-05).

Reads the pinned Parquet files of tools/real-turns/files.json (kept in soplang-nlu/.local-data/official/real-import/,
data only, no dataset code) with the screens of tools/real-turns/select.py, and writes one JSON line per turn:
{source, kind, source_id, group, text}. Only the training side of each source's evaluation split is read:
  - WildChat-1M (ODC-BY-1.0): conversations whose salted hash bucket is not the evaluation bucket of select.py; the
    first user turn and the first assistant answer, both screened like select.py (moderation flags, Detoxify,
    privacy, secrets, sensitive words, topic list, English);
  - oasst2 (Apache-2.0): the upstream train split only (the evaluation turns come from validation); prompter and
    assistant messages, reviewed, English, no blocking label, low toxicity, screened like select.py;
  - GSM8K (MIT): the train split only (the evaluation turns come from test); questions and answers (the calculator
    notes <<...>> and the final "#### n" line removed).
Usage: uv run --no-project --python 3.12 --with pyarrow python -I tools/real-prose/dump-turns.py <out.jsonl>
"""
import json
import re
import runpy
import sys
from pathlib import Path

import pyarrow.parquet as pq

sel = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'real-turns/select.py'))
work, eligible, rank, labels_block = sel['work'], sel['eligible'], sel['rank'], sel['labels_block']
out = open(sys.argv[1], 'w')
counts = {}


def put(source, kind, source_id, group, text):
    out.write(json.dumps(dict(source=source, kind=kind, source_id=source_id, group=group, text=text)) + '\n')
    counts[source + '/' + kind] = counts.get(source + '/' + kind, 0) + 1


def batches(source):
    for file in sorted((work / source).glob('*.parquet')):
        split = file.name.split('-')[0]
        for batch in pq.ParquetFile(file).iter_batches(batch_size=500):
            for r in batch.to_pylist():
                yield split, r


for split, r in batches('wildchat'):
    conv = r['conversation']
    if not conv or conv[0]['role'] != 'user': continue
    key = r['conversation_hash']
    if int(rank('wildchat', key)[:8], 16) % 10 == 0: continue  # the evaluation bucket of select.py
    if r['language'] != 'English' or r['toxic'] or r['redacted']: continue
    mod = (r['openai_moderation'] or [])[:2]
    if len(mod) < 2 or any(not m or not m.get('categories') or not m.get('category_scores') for m in mod): continue  # both turns must carry flags
    if any(m['flagged'] or any(m['categories'].values()) for m in mod): continue
    if max((m['category_scores'].get(k) or 0) for m in mod for k in ['sexual', 'sexual/minors', 'hate', 'harassment', 'violence/graphic']) >= .005: continue
    det = (r['detoxify_moderation'] or [])[:2]
    if len(det) < 2 or any(not d for d in det) or max((v or 0) for d in det for v in d.values()) >= .10: continue
    for k, t in enumerate(conv[:2]):
        if t['toxic'] or t['redacted'] or t['language'] != 'English': break
        if eligible(t['content']): put('wildchat', t['role'], f'{key}/{k}', key, t['content'])

for split, r in batches('oasst2'):
    if split != 'train' or r['lang'] != 'en' or r['review_result'] is not True or r['deleted'] or r['synthetic']: continue
    labels = r['labels'] or {}
    ratings = dict(zip(labels.get('name') or [], labels.get('value') or []))
    if not ratings or any((ratings.get(k) or 0) > 0 for k in labels_block): continue
    if max((r['detoxify'] or {}).values(), default=0) >= .10: continue
    if eligible(r['text']): put('oasst2', r['role'], r['message_id'], r['message_tree_id'], r['text'])

for file in sorted((work / 'gsm8k').glob('train-*.parquet')):
    rows = pq.read_table(file).to_pylist()
    for i, r in enumerate(rows):
        put('gsm8k', 'question', f'train/{i}', f'train/{i}', r['question'])
        answer = re.sub(r'<<[^>]*>>', '', r['answer'])
        answer = '\n'.join(l for l in answer.split('\n') if not l.startswith('####')).strip()
        put('gsm8k', 'answer', f'train/{i}/answer', f'train/{i}', answer)
out.close()
print(json.dumps(counts, indent=1))
