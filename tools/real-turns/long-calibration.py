"""Calibration of the DeepSeek syntax judge on long segments (2026-12-05 long-label run): circuits the Codex judge
already graded, 21 or more words, half accepted and half rejected, drawn by a seeded hash.
  spacy:   spaCy's circuits of the judge stage (imported/_work/real-segments-v1/judge/spacy)
  written: circuits Codex wrote (imported/_work/real-segments-v1/write)
Writes long/calibration/<kind>/0001.csv (n, text, sop) and 0001.codex.jsonl (n, grade) for judge-batch.mjs --engine vibe.
  python3 -I tools/real-turns/long-calibration.py [per class = 50] [min words = 21] [max words = 9999] [suffix = '']
With a suffix the packets go to long/calibration/<kind><suffix>/ (for example -short: 6 to 20 words)."""
import csv, glob, hashlib, json, os, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
work = os.path.join(root, 'imported/_work/real-segments-v1')
per = int(sys.argv[1]) if len(sys.argv) > 1 else 50
lo = int(sys.argv[2]) if len(sys.argv) > 2 else 21
hi = int(sys.argv[3]) if len(sys.argv) > 3 else 9999
suffix = sys.argv[4] if len(sys.argv) > 4 else ''
ok = lambda g: g in ('L8', 'L9', 'L10')
for kind, pattern in (('spacy', 'judge/spacy/*/*.circuits.jsonl'), ('written', 'write/*/*.circuits.jsonl')):
    rows = []
    for c in sorted(glob.glob(os.path.join(work, pattern))):
        v = c.replace('.circuits.jsonl', '.verdicts.jsonl')
        if not os.path.exists(v): continue
        by = {json.loads(l)['n']: json.loads(l) for l in open(c) if l.strip()}
        for l in open(v):
            if not l.strip(): continue
            g = json.loads(l); r = by.get(g['n'])
            if r and lo <= len(r['text'].split()) <= hi: rows.append((r['text'], r['sop'], g['grade']))
    seen, uniq = set(), []
    for t, s, g in rows:
        if t not in seen: seen.add(t); uniq.append((t, s, g))
    rank = lambda r: hashlib.sha256(('long-calibration-1\0' + r[0]).encode()).hexdigest()
    pick = sorted([r for r in uniq if ok(r[2])], key=rank)[:per] + sorted([r for r in uniq if not ok(r[2])], key=rank)[:per]
    pick.sort(key=rank)
    d = os.path.join(work, 'long/calibration', kind + suffix); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, '0001.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['n', 'text', 'sop'])
        for i, (t, s, g) in enumerate(pick): w.writerow([i + 1, t, s])
    with open(os.path.join(d, '0001.codex.jsonl'), 'w') as f:
        for i, (t, s, g) in enumerate(pick): f.write(json.dumps({'n': i + 1, 'grade': g}) + '\n')
    print(kind, len(uniq), f'graded rows of {lo}-{hi} words;', len(pick), 'drawn')
