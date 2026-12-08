"""Candidates of the fresh semantic-goal evaluation pool (semantic-goal/eval/fresh/, README.md there): one user turn per
conversation, with the earlier user turns of the same conversation as context, from sources and parts never imported
before. Run with python -I (PyArrow). Downloads are read as data only (Parquet, gzip JSON lines); no dataset script runs.

  python -I tools/fresh-eval/extract.py --downloads imported/_downloads --out candidates.jsonl

Sources (files under imported/_downloads/, fetched 2026-12-08 from Hugging Face):
  wildchat-4.8m  allenai/WildChat-4.8M (ODC-BY 1.0), shards train-00070 and train-00085 of 86: conversations of April and
                 July 2025, after the end of WildChat-1M (April 2024; every WildChat-1M hash is also left out by
                 the deduplication). English (conversation language), not toxic, not redacted.
  arena-140k     lmarena-ai/arena-human-preference-140k, shard train-00006 of 7 (user prompts CC-BY-4.0; the model
                 outputs are not used). language en, is_code False; user text parts only (no image turns).
  hh-rlhf-test   Anthropic/hh-rlhf (MIT), the test files of helpful-base, helpful-online, helpful-rejection-sampled
                 (only helpful-base train was used before): the human turns of the `chosen` transcript.
One turn per conversation: the first user turn, or (for a third of the conversations with two or more user turns,
chosen by a seeded hash) a later one, whose earlier user turns become the context (messages separated by a blank line,
as lib/goal-session.mjs messagesOf reads them; a blank line inside a message becomes one line break).
Kept: 3 to 400 words, at most 3,000 characters; context at most 600 words.
Output rows: {source, source_id, conversation, turn, context, input, licence, words}.
"""
import argparse, ast, gzip, hashlib, json, os, re

SALT = 'fresh-eval-1'
MAX_WORDS, MAX_CHARS, MAX_CONTEXT = 400, 3000, 600


def h(*parts):
    return int(hashlib.sha256('\0'.join([SALT, *map(str, parts)]).encode()).hexdigest()[:8], 16)


def words(t):
    return len(t.split())


def clean_message(t):
    t = t.replace('\r\n', '\n').strip()
    return re.sub(r'\n[ \t]*\n+', '\n', t)


def ok(t):
    return t and 3 <= words(t) <= MAX_WORDS and len(t) <= MAX_CHARS


def pick(source, conv, turns, licence, out):
    """turns: the user messages of one conversation, in order"""
    turns = [t.strip() for t in turns]
    if not turns:
        return
    k = 0
    if len(turns) >= 2 and h(source, conv, 'later') % 3 == 0:
        k = 1 + h(source, conv, 'turn') % (len(turns) - 1)
    inp = turns[k]
    context = '\n\n'.join(clean_message(t) for t in turns[:k] if t.strip())
    if k and (words(context) > MAX_CONTEXT or not all(turns[:k])):
        k, inp, context = 0, turns[0], ''
    if not ok(inp):
        return
    out.append({'source': source, 'source_id': f'{conv}#{k + 1}', 'conversation': conv, 'turn': k + 1, 'context': context,
                'input': inp, 'licence': licence, 'words': words(inp)})


def wildchat(dl, out):
    import pyarrow.parquet as pq
    for f in sorted(os.listdir(os.path.join(dl, 'wildchat-4.8m'))):
        if not f.endswith('.parquet'):
            continue
        t = pq.ParquetFile(os.path.join(dl, 'wildchat-4.8m', f))
        for b in t.iter_batches(columns=['conversation_hash', 'conversation', 'language', 'toxic', 'redacted'], batch_size=4000):
            for r in b.to_pylist():
                if r['language'] != 'English' or r['toxic'] or r['redacted']:
                    continue
                turns = [m['content'] or '' for m in r['conversation'] if m['role'] == 'user']
                pick('wildchat-4.8m', r['conversation_hash'], turns, 'ODC-BY-1.0', out)


def arena(dl, out):
    import pyarrow.parquet as pq
    for f in sorted(os.listdir(os.path.join(dl, 'arena-140k'))):
        if not f.endswith('.parquet'):
            continue
        t = pq.read_table(os.path.join(dl, 'arena-140k', f), columns=['id', 'conversation_a', 'language', 'is_code'])
        for r in t.to_pylist():
            if r['language'] != 'en' or str(r['is_code']) == 'True':
                continue
            conv = r['conversation_a']
            if isinstance(conv, str):
                try:
                    conv = ast.literal_eval(conv)   # a Python literal (lists, dicts, strings): parsed, never executed
                except Exception:
                    continue
            turns, bad = [], False
            for m in conv:
                if m.get('role') != 'user':
                    continue
                parts = m.get('content') or []
                if isinstance(parts, str):
                    turns.append(parts); continue
                if any(p.get('image') for p in parts if isinstance(p, dict)):
                    bad = True
                turns.append(' '.join(p.get('text') or '' for p in parts if isinstance(p, dict) and p.get('type') == 'text'))
            if not bad:
                pick('arena-140k', r['id'], turns, 'CC-BY-4.0', out)


def hh(dl, out):
    d = os.path.join(dl, 'hh-rlhf-test')
    for f in sorted(os.listdir(d)):
        if not f.endswith('.jsonl.gz'):
            continue
        part = f.replace('_test.jsonl.gz', '')
        with gzip.open(os.path.join(d, f), 'rt', encoding='utf8') as fh:
            for i, line in enumerate(fh):
                chosen = json.loads(line)['chosen']
                pieces = re.split(r'\n\n(Human|Assistant): ', '\n\n' + chosen.lstrip('\n'))
                turns = [pieces[j + 1] for j in range(1, len(pieces) - 1, 2) if pieces[j] == 'Human']
                pick('hh-rlhf-test', f'{part}/test/{i}', turns, 'MIT', out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--downloads', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    out = []
    for fn in (wildchat, arena, hh):
        n = len(out)
        fn(a.downloads, out)
        print(f'extract: {fn.__name__}: {len(out) - n} candidates', flush=True)
    with open(a.out, 'w', encoding='utf8') as f:
        for i, r in enumerate(out):
            r['id'] = f'c{i}'
            f.write(json.dumps(r, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main()
