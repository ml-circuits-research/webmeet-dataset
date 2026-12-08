"""Same-conversation leakage of the semantic-goal evaluation pool: for each row of the pool (a draw.jsonl of
run-official.mjs prepare with SOP_SG_SHARE=1), is its conversation (WildChat conversation hash, oasst2 message tree,
GSM8K row id) also named in a training folder?

  python -I tools/fresh-eval/audit-ids.py --pool pool.jsonl --oasst2 <oasst2 messages .jsonl.gz> --out ids.json \
      --train <folder or file> [--train ...]

Ids are found by pattern in every text file of the training folders (32-hex WildChat hashes, oasst2 UUIDs, GSM8K
'train/N' / 'test/N' in files that name gsm8k), as soplang-nlu strategies/syntactic-segmenter/pretrain-extract.py does.
Also reported: whether a WildChat hash falls in the evaluation bucket of the real-turn split (the bucket the
segmenter pretraining left out: sha256('official-real-2\\0wildchat\\0<hash>')[:8] mod 10 == 0).
"""
import argparse, collections, gzip, hashlib, json, os, re

HEX = re.compile(r'(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])')
UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
GSM = re.compile(r'(?<![\w/])(train|test)/(\d+)(?!\d)')


def files(p):
    if os.path.isfile(p):
        yield p
        return
    for root, dirs, fs in os.walk(p):
        dirs[:] = [d for d in dirs if d != '.git']
        for f in fs:
            if re.search(r'\.(csv|jsonl|json|tsv|md|txt)(\.gz)?$', f):
                yield os.path.join(root, f)


def eval_bucket(conv):
    return int(hashlib.sha256('\0'.join(['official-real-2', 'wildchat', conv]).encode()).hexdigest()[:8], 16) % 10 == 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pool', required=True)
    ap.add_argument('--oasst2', required=True)
    ap.add_argument('--train', action='append', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    pool = [json.loads(l) for l in open(a.pool, encoding='utf8') if l.strip()]
    tree, split_of = {}, {}
    with gzip.open(a.oasst2, 'rt', encoding='utf8') as f:
        for line in f:
            m = json.loads(line)
            tree[m['message_id']] = m.get('message_tree_id') or m['message_id']
    hexes, uuids, gsm, where = set(), set(), set(), collections.defaultdict(set)
    for root in a.train:
        for p in files(root):
            if os.path.getsize(p) > 2e9:
                continue
            op = gzip.open(p, 'rt', errors='replace') if p.endswith('.gz') else open(p, errors='replace')
            with op as f:
                t = f.read()
            for h in HEX.findall(t):
                hexes.add(h); where[h].add(root)
            for u in UUID.findall(t):
                uuids.add(u); where[u].add(root)
            if 'gsm8k' in t or 'gsm8k' in p:
                for x, y in GSM.findall(t):
                    gsm.add(f'{x}/{y}'); where[f'{x}/{y}'].add(root)
    train_trees = collections.defaultdict(set)
    for u in uuids:
        if u in tree:
            for r in where[u]:
                train_trees[tree[u]].add(r)
    out = collections.defaultdict(lambda: collections.Counter())
    examples = collections.defaultdict(list)
    for r in pool:
        s, sid, key = r['source'], str(r.get('source_id') or ''), (r['source'], r['part'])
        c = out[f'{s} | {r["part"]}']
        c['rows'] += 1
        hit = set()
        if s == 'wildchat' and HEX.fullmatch(sid):
            c['in eval bucket'] += eval_bucket(sid)
            hit = where.get(sid, set())
        elif s == 'oasst2' and sid in tree:
            hit = train_trees.get(tree[sid], set())
            if sid in uuids:
                c['same message id in training'] += 1
        elif s == 'gsm8k' and GSM.fullmatch(sid):
            hit = where.get(sid, set())
        if hit:
            c['conversation in training'] += 1
            for h in hit:
                c['in ' + os.path.basename(h.rstrip('/')) + ' (' + h.split('/')[-2] + ')'] += 1
            if len(examples[s]) < 5:
                examples[s].append({'source_id': sid, 'part': r['part'], 'where': sorted(hit), 'input': r['input'][:120]})
    json.dump({'counts': {k: dict(v) for k, v in sorted(out.items())}, 'examples': examples}, open(a.out, 'w'), indent=1)
    print(json.dumps({k: dict(v) for k, v in sorted(out.items())}, indent=1))


if __name__ == '__main__':
    main()
