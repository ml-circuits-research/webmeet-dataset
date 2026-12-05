"""Counts of the long-segment run (2026-12-05) for soplang-nlu eval-results/2026-12-05-long-labels/README.md:
selection, writing, DeepSeek verdicts and acceptance by length and group, tokens of Codex and DeepSeek, calibration.
  python3 -I tools/real-turns/long-stats.py > ../soplang-nlu/eval-results/2026-12-05-long-labels/stats.json"""
import csv, glob, json, os, re, collections
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
L = os.path.join(root, 'imported/_work/real-segments-v1/long')
ok = lambda g: g in ('L8', 'L9', 'L10')
jl = lambda f: [json.loads(l) for l in open(f) if l.strip()] if os.path.exists(f) else []
sel = jl(os.path.join(L, 'selected.jsonl'))
band = lambda w: '1-10' if w <= 10 else '11-20' if w <= 20 else '21-40' if w <= 40 else '41-80' if w <= 80 else '81+'
written, verdict = {}, {}
for f in sorted(glob.glob(os.path.join(L, 'write/[0-9][0-9][0-9][0-9].csv'))):
    base = f[:-4]
    circ = {r['n']: r for r in jl(base + '.circuits.jsonl')}
    for r in circ.values(): written.setdefault(r['text'], r['sop'])
    for v in jl(base + '.verdicts.jsonl'):
        r = circ.get(v['n'])
        if r: verdict.setdefault(r['text'], v['grade'])
out = {'selected': len(sel), 'groups': {}, 'lengths': {}, 'targeted': {}}
def add(table, key, r):
    t = table.setdefault(key, {'selected': 0, 'written': 0, 'judged': 0, 'accepted': 0})
    t['selected'] += 1
    if r['text'] in written: t['written'] += 1
    if r['text'] in verdict: t['judged'] += 1; t['accepted'] += ok(verdict[r['text']])
for r in sel:
    add(out['groups'], r['group'].replace('targeted: ', 'targeted ') if not r['group'].startswith('targeted') else 'targeted (all)', r)
    if r['group'].startswith('targeted'): add(out['targeted'], r['group'][10:], r)
    add(out['lengths'], band(r['words']), r)
grades = collections.Counter(verdict.values()); out['grades'] = dict(sorted(grades.items()))
# tokens
codex = {'calls': 0, 'tokens': 0}
for f in glob.glob(os.path.join(L, 'write/*.circuits.log')):
    for x in jl(f):
        m = re.search(r'tokens used\s*\n?([\d,]+)', x.get('stderrTail', ''))
        codex['calls'] += 1
        if m: codex['tokens'] += int(m.group(1).replace(',', ''))
def ds(pattern):
    t = {'calls': 0, 'input': 0, 'output': 0}
    for f in glob.glob(os.path.join(L, pattern)):
        for x in jl(f):
            u = (x.get('cost') or {}).get('usage') or {}
            t['calls'] += 1; t['input'] += u.get('input_tokens', 0); t['output'] += u.get('output_tokens', 0)
    t['usd'] = round(t['input'] * 0.30e-6 + t['output'] * 1.20e-6, 2)
    return t
out['codexWrite'] = codex
out['deepseekJudge'] = ds('write/*.verdicts.log')
out['deepseekCalibration'] = ds('calibration/*/*.log')
cal = {}
for d in sorted(glob.glob(os.path.join(L, 'calibration/*/'))):
    c = {x['n']: x['grade'] for x in jl(os.path.join(d, '0001.codex.jsonl'))}
    for f in sorted(glob.glob(os.path.join(d, '0001.deepseek*.jsonl'))):
        v = {x['n']: x['grade'] for x in jl(f)}
        m = collections.Counter(('codexA' if ok(c[n]) else 'codexR') + '/' + ('dsA' if ok(g) else 'dsR') for n, g in v.items() if n in c)
        cal[os.path.basename(d.rstrip('/')) + ' ' + os.path.basename(f)[5:-6]] = dict(sorted(m.items()))
out['calibration'] = cal
print(json.dumps(out, indent=1))
