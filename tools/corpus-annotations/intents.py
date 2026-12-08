# The single-query intent sets -> corpus-annotations/{train,eval}/{clinc150,nlupp,snips-nlu-benchmark,snips-built-in-intents}/
# (README.md of the layer). Reads the downloaded data files imported/_downloads/clinc150/data_{full,oos_plus}.json,
# nlupp/{banking,hotels}/fold*.json, snips/custom/*.json, snips/builtin/benchmark_data.json. Mappings:
# corpus-annotations/mappings/{clinc150,nlupp,snips}.json. No context (single queries).
#   python3 -I tools/corpus-annotations/intents.py
import sys, os, json, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

def clean(t): return re.sub(r'\s+', ' ', t or '').strip()

def clinc():
    M = mapping('clinc150'); b = Builder('clinc150'); seen = set()
    for variant in ('data_full', 'data_oos_plus'):
        for split, rows in json.load(open(os.path.join(DOWNLOADS, 'clinc150', variant + '.json'))).items():
            for i, (text, intent) in enumerate(rows):
                text = clean(text)
                if (text, intent, split.endswith('test')) in seen: continue
                seen.add((text, intent, split.endswith('test')))
                t = M['intents'].get(intent)
                b.add({'input': text, 'source_id': f'{variant}:{split}:{i}', 'split': split, 'domain': intent, 'context': '',
                       'goal_types': [t] if t else [], 'roles': [], 'refs': [], 'original': {'intent': intent}}, f'{variant}:{split}:{i}', split in ('test', 'oos_test'))
    b.finish()

def nlupp():
    M = mapping('nlupp'); b = Builder('nlupp')
    for domain in ('banking', 'hotels'):
        for path in sorted(glob.glob(os.path.join(DOWNLOADS, 'nlupp', domain, 'fold*.json'))):
            fold = os.path.basename(path)[:-5]
            for i, d in enumerate(json.load(open(path))):
                raw = d.get('text', ''); text = clean(raw)
                types = []
                for x in d.get('intents') or []:
                    t = M['intents'].get(x)
                    if t and t not in types: types.append(t)
                for a, c in M['precedence']:
                    if a in types and c in types: types.remove(c)
                roles = []
                for slot, v in (d.get('slots') or {}).items():
                    role = M['roles'].get(slot); sp = find_span(text, clean(v.get('text')))
                    if role and sp: roles.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': slot})
                b.add({'input': text, 'source_id': f'{domain}/{fold}:{i}', 'split': fold, 'domain': domain, 'context': '', 'goal_types': types,
                       'roles': roles, 'refs': [], 'original': {'intents': d.get('intents') or [], 'slots': d.get('slots') or {}}}, f'{domain}/{fold}:{i}', False)
    b.finish()

def snips():
    M = mapping('snips'); b = Builder('snips-nlu-benchmark')
    for path in sorted(glob.glob(os.path.join(DOWNLOADS, 'snips', 'custom', '*.json'))):
        name = os.path.basename(path)[:-5]
        if name.startswith('train_') and not name.endswith('_full'): continue   # the _full files hold them
        test = name.startswith('validate_')
        for intent, rows in json.load(open(path, encoding='utf-8', errors='replace')).items():
            for i, r in enumerate(rows):
                text, roles, refs, at, parts = '', [], [], 0, []
                for part in r.get('data', []):
                    s = part.get('text', '')
                    start = len(text); text += s
                    if 'entity' in part: parts.append((part['entity'], start, len(text)))
                lead = len(text) - len(text.lstrip()); text = text.strip()
                for ent, a, c in parts:
                    a, c = max(0, a - lead), min(len(text), c - lead)
                    while a < c and text[a].isspace(): a += 1
                    while c > a and text[c - 1].isspace(): c -= 1
                    if a >= c: continue
                    if M['refs'].get(ent):
                        w = text[a:c]
                        refs.append({'kind': M['refs'][ent], 'piece': text, 'word': w, 'n': 1 + len(re.findall(r'\b' + re.escape(w.lower()) + r'\b', text[:a].lower())),
                                     'start': a, 'end': c, 'refers': 'outside', 'where': 'session', 'antecedent': None, 'distance': 'unknown'})
                    elif M['roles'].get(ent): roles.append({'role': M['roles'][ent], 'text': text[a:c], 'start': a, 'end': c, 'slot': ent})
                if '  ' in text: continue
                t = M['intents'].get(intent)
                b.add({'input': text, 'source_id': f'{name}:{i}', 'split': name, 'domain': intent, 'context': '', 'goal_types': [t] if t else [],
                       'roles': roles, 'refs': refs, 'original': {'intent': intent, 'entities': [{'entity': e, 'text': text[max(0, a - lead):c - lead]} for e, a, c in parts]}}, f'{name}:{i}', test)
    b.finish()
    b = Builder('snips-built-in-intents')
    d = json.load(open(os.path.join(DOWNLOADS, 'snips', 'builtin', 'benchmark_data.json')))
    for dom in d.get('domains', []):
        for it in dom.get('intents', []):
            for i, q in enumerate(it.get('queries', [])):
                t = M['intents'].get(it['name']); text = clean(q.get('text'))
                b.add({'input': text, 'source_id': f"builtin:{it['name']}:{i}", 'split': '', 'domain': it['name'], 'context': '', 'goal_types': [t] if t else [],
                       'roles': [], 'refs': [], 'original': {'intent': it['name']}}, f"builtin:{it['name']}:{i}", False)
    b.finish()

if __name__ == '__main__':
    clinc(); nlupp(); snips()
