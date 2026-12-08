"""Overlap of a set of target texts with a list of corpora: exact matches (normalised text), near-duplicates (word
3-gram Jaccard >= 0.6, normalised text) and sentences of the target found whole in a corpus text.

Used for the leakage audit of the semantic-goal evaluation pool and for the deduplication of the fresh pool
(semantic-goal/eval/fresh/, tools/fresh-eval/README.md). Run with python -I (the project's Python has PyArrow).

  python -I tools/fresh-eval/neardup.py --targets targets.jsonl --corpora corpora.json --out hits.jsonl [--workers 6]

targets.jsonl: {"id": ..., "text": ...} per line.
corpora.json:  [{"name": ..., "paths": [file or folder, ...], "kind": "auto" | "wildchat-parquet" | "json-list",
                 "exclude": optional regex of paths to skip, "maxBytes": optional size limit of a file}]
               folders are walked; files ending .csv .jsonl .json .tsv (and .gz, .pending) are read; "auto" picks by extension.
hits.jsonl:    per target with any hit: {"id", "exact": [corpus names], "near": {corpus: best jaccard},
               "nearExample": {corpus: text excerpt}, "pieces": {corpus: number of the target's sentences found}}
Normalised text: Unicode NFKC, lower case, every run of characters that are not letters or digits -> one space.
A sentence (piece) of a target: a line or a sentence (split after . ! ?) of 5 words or more; found when a corpus text,
or a line or sentence of it, is the same piece after normalisation.
"""
import argparse, csv, gzip, json, os, re, sys, unicodedata
from multiprocessing import Pool

csv.field_size_limit(1 << 30)
NON = re.compile(r'[\W_]+', re.U)
SENT = re.compile(r'(?<=[.!?])\s+|\n+')
KEYS = {'text', 'input', 'context', 'content', 'prompt', 'question', 'instruction', 'response', 'message', 'utterance',
        'sentence', 'chosen', 'rejected', 'piece', 'turn_text'}
CSV_COLS = ['text', 'input', 'context', 'sentence', 'piece', 'message', 'utterance', 'question']
THRESHOLD = 0.6


def norm(s):
    return NON.sub(' ', unicodedata.normalize('NFKC', s).lower()).strip()


def shingles(n):
    w = n.split()
    if len(w) < 3:
        return frozenset()
    return frozenset(hash(' '.join(w[i:i + 3])) for i in range(len(w) - 2))


def pieces(s):
    out = set()
    for p in SENT.split(s):
        n = norm(p)
        if len(n.split()) >= 5:
            out.add(n)
    return out


# ---- reading the corpora: every string that is a text
def split_dialogue(s):
    if '\n\nHuman:' in s or '\n\nAssistant:' in s:
        return [p.strip() for p in re.split(r'\n\n(?:Human|Assistant):', s) if p.strip()]
    return [s]


def strings_of(v, out):
    if isinstance(v, dict):
        for k, x in v.items():
            if k in KEYS and isinstance(x, str):
                out.extend(split_dialogue(x))
            elif k == 'w' and isinstance(x, list) and x and isinstance(x[0], str):
                out.append(' '.join(x))
            else:
                strings_of(x, out)
    elif isinstance(v, list):
        for x in v:
            strings_of(x, out)


def opener(path):
    return gzip.open(path, 'rt', encoding='utf8', errors='replace') if path.endswith('.gz') else open(path, encoding='utf8', errors='replace')


def texts_of_file(path, kind):
    base = path[:-8] if path.endswith('.pending') else path
    base = base[:-3] if base.endswith('.gz') else base
    if kind == 'wildchat-parquet':
        import pyarrow.parquet as pq
        f = pq.ParquetFile(path)
        for b in f.iter_batches(columns=['conversation'], batch_size=2000):
            for conv in b.column(0).to_pylist():
                for m in conv or []:
                    if m.get('content'):
                        yield m['content']
        return
    if kind == 'json-list':
        with opener(path) as f:
            for x in json.load(f):
                if isinstance(x, str):
                    yield x
        return
    if base.endswith('.csv') or base.endswith('.tsv'):
        with opener(path) as f:
            r = csv.reader(f, delimiter='\t' if base.endswith('.tsv') else ',')
            head = next(r, None)
            if not head:
                return
            cols = [i for i, h in enumerate(head) if h.strip().lower() in CSV_COLS] or [0]
            for row in r:
                for i in cols:
                    if i < len(row) and row[i].strip():
                        yield row[i]
        return
    if base.endswith('.jsonl'):
        with opener(path) as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    v = json.loads(line)
                except Exception:
                    continue
                out = []
                if isinstance(v, str):
                    out.append(v)
                else:
                    strings_of(v, out)
                yield from out
        return
    if base.endswith('.json'):
        try:
            with opener(path) as f:
                v = json.load(f)
        except Exception:
            return
        out = []
        if isinstance(v, list) and v and all(isinstance(x, str) for x in v[:50]):
            out = [x for x in v if isinstance(x, str)]
        else:
            strings_of(v, out)
        yield from out


def walk(p, exclude=None, max_bytes=None):
    if os.path.isdir(p):
        for root, dirs, files in os.walk(p):
            dirs[:] = sorted(d for d in dirs if d != '.git')
            for f in sorted(files):
                q = os.path.join(root, f)
                if not re.search(r'\.(csv|jsonl|json|tsv|parquet)(\.gz)?(\.pending)?$', f):
                    continue
                if (exclude and re.search(exclude, q)) or (max_bytes and os.path.getsize(q) > max_bytes):
                    continue
                yield q
    elif os.path.exists(p):
        yield p


# ---- the index of the targets (shared by the workers through fork)
T = {}


def build_index(targets):
    exact, piece_of, sets, df = {}, {}, [], {}
    for i, t in enumerate(targets):
        n = norm(t['text'])
        exact.setdefault(n, []).append(i)
        for p in pieces(t['text']):
            piece_of.setdefault(p, []).append(i)
        s = shingles(n)
        sets.append(s)
        for h in s:
            df[h] = df.get(h, 0) + 1
    # prefix filter: a corpus set S with Jaccard(T, S) >= t shares at least t|T| shingles with T, so it shares one of
    # the |T| - ceil(t|T|) + 1 rarest shingles of T (pigeonhole); only those are indexed
    prefix = {}
    import math
    for i, s in enumerate(sets):
        if not s:
            continue
        k = len(s) - math.ceil(THRESHOLD * len(s)) + 1
        for h in sorted(s, key=lambda h: (df[h], h))[:k]:
            prefix.setdefault(h, []).append(i)
    T.update(exact=exact, piece_of=piece_of, sets=sets, prefix=prefix, n=len(targets))


def scan(job):
    path, kind = job
    E, P, S, X = T['exact'], T['piece_of'], T['sets'], T['prefix']
    exact, near, ex, pc = set(), {}, {}, {}
    count = 0
    try:
        for text in texts_of_file(path, kind):
            count += 1
            n = norm(text)
            if not n:
                continue
            for i in E.get(n, ()):
                exact.add(i)
            if P:
                if n in P:
                    for i in P[n]:
                        pc.setdefault(i, set()).add(n)
                if len(n) > 30:
                    for p in pieces(text):
                        for i in P.get(p, ()):
                            pc.setdefault(i, set()).add(p)
            s = shingles(n)
            if not s:
                continue
            cand = set()
            for h in s:
                c = X.get(h)
                if c:
                    cand.update(c)
            for i in cand:
                ts = S[i]
                if len(ts) < THRESHOLD * len(s) or len(s) < THRESHOLD * len(ts):
                    continue
                inter = len(ts & s)
                j = inter / (len(ts) + len(s) - inter)
                if j >= THRESHOLD and j > near.get(i, 0):
                    near[i] = j
                    ex[i] = text[:200]
    except Exception as e:  # a broken file is reported, not fatal
        print(f'neardup: {path}: {e}', file=sys.stderr)
    return path, count, exact, near, ex, {i: len(v) for i, v in pc.items()}, {i: list(v) for i, v in pc.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--targets', required=True)
    ap.add_argument('--corpora', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--workers', type=int, default=6)
    a = ap.parse_args()
    targets = [json.loads(l) for l in open(a.targets, encoding='utf8') if l.strip()]
    corpora = json.load(open(a.corpora, encoding='utf8'))
    build_index(targets)
    hits = [dict(id=t['id'], exact=[], near={}, nearExample={}, pieces={}) for t in targets]
    piece_sets = [dict() for _ in targets]
    summary = {}
    for c in corpora:
        jobs = [(p, c.get('kind', 'auto')) for root in c['paths'] for p in walk(root, c.get('exclude'), c.get('maxBytes'))]
        if c.get('kind', 'auto') == 'auto':
            jobs = [j for j in jobs if not j[0].endswith('.parquet')]
        texts = 0
        with Pool(a.workers) as pool:
            for path, count, exact, near, ex, pc, pcl in pool.imap_unordered(scan, jobs):
                texts += count
                for i in exact:
                    if c['name'] not in hits[i]['exact']:
                        hits[i]['exact'].append(c['name'])
                for i, j in near.items():
                    if j > hits[i]['near'].get(c['name'], 0):
                        hits[i]['near'][c['name']] = round(j, 3)
                        hits[i]['nearExample'][c['name']] = ex[i]
                for i, v in pcl.items():
                    piece_sets[i].setdefault(c['name'], set()).update(v)
        summary[c['name']] = {'files': len(jobs), 'texts': texts}
        print(f"neardup: {c['name']}: {len(jobs)} files, {texts} texts", file=sys.stderr, flush=True)
    with open(a.out, 'w', encoding='utf8') as f:
        for i, h in enumerate(hits):
            h['pieces'] = {k: len(v) for k, v in piece_sets[i].items()}
            h['ownPieces'] = len(pieces(targets[i]['text']))
            if h['exact'] or h['near'] or h['pieces']:
                f.write(json.dumps(h, ensure_ascii=False) + '\n')
    json.dump(summary, open(a.out + '.corpora.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
