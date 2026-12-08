# PRESTO (English, en-US) -> corpus-annotations/{train,eval}/presto/ (README.md of the layer). Reads the downloaded data
# file imported/_downloads/presto/presto_v1.zip (presto_{train,dev,test}.jsonl). Mapping: corpus-annotations/mappings/presto.json.
# train and dev -> train/; test -> eval/. Code-mixed examples are left out (another language in the turn).
#   python3 -I tools/corpus-annotations/presto.py
import sys, os, json, re, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

M = mapping('presto')
ANAPHORS = {'it', 'that', 'this', 'there', 'them', 'those', 'these', 'one', 'they', 'he', 'she', 'him', 'her', 'his', 'its', 'their'}

def parse(t):
    toks = re.findall(r'«[^»]*»|\(|\)|[^\s()«»]+', t)
    pos = 0
    def seq(stop):
        nonlocal pos
        out = []
        while pos < len(toks) and toks[pos] != stop:
            tk = toks[pos]; pos += 1
            if pos < len(toks) and toks[pos] == '(':
                pos += 1; kids = seq(')'); pos += 1
                out.append(('call', tk, kids))
            elif tk.startswith('«'): out.append(('val', tk[1:-1].strip()))
            else: out.append(('sym', tk))
        return out
    return seq(None)

def first_value(nodes):
    for n in nodes:
        if n[0] == 'val': return n[1]
        if n[0] == 'call':
            v = first_value(n[2])
            if v: return v
    return None

def main():
    b = Builder('presto')
    z = zipfile.ZipFile(os.path.join(DOWNLOADS, 'presto', 'presto_v1.zip'))
    for split in ('train', 'dev', 'test'):
        for line in z.open(f'presto_{split}.jsonl'):
            d = json.loads(line); m = d['metadata']
            if m.get('locale') != 'en-US' or m.get('linguistic_phenomena') == 'code-mixing': continue
            text = re.sub(r'\s+', ' ', d['inputs']).strip()
            tree = parse(d['targets'])
            root = tree[0] if tree and tree[0][0] == 'call' else None
            types, roles, refs = [], [], []
            if root and M['functions'].get(root[1]): types.append(M['functions'][root[1]])
            ph = M['phenomena'].get(m.get('linguistic_phenomena') or '')
            if ph and ph not in types: types.append(ph)
            if root:
                kids = root[2]
                for i, n in enumerate(kids):
                    if n[0] != 'sym' or i + 1 >= len(kids): continue
                    arg, val = n[1], kids[i + 1]
                    if val[0] == 'sym' and val[1] in M['refs']:
                        e = {'kind': M['refs'][val[1]], 'slot': arg, 'piece': text, 'refers': 'outside', 'where': 'context', 'antecedent': None, 'distance': 'unknown'}
                        c = [(x.group(0).lower(), x.start(), x.end()) for x in re.finditer(r"[^\W_]+", text) if x.group(0).lower() in ANAPHORS]
                        if len(c) == 1: e.update({'word': c[0][0], 'n': 1, 'start': c[0][1], 'end': c[0][2], 'word_by': 'the one anaphoric word of the turn'})
                        else: e['word'] = None
                        refs.append(e); continue
                    if val[0] == 'call' and any(x[0] == 'call' and x[1] in M['refs'] for x in val[2]):
                        refs.append({'kind': 'given', 'slot': arg, 'piece': text, 'refers': 'outside', 'where': 'context', 'antecedent': None, 'word': None, 'distance': 'unknown'})
                    role = M.get('roles_by_function', {}).get(root[1], {}).get(arg) or M['roles'].get(arg)
                    v = val[1] if val[0] == 'val' else first_value(val[2]) if val[0] == 'call' else None
                    sp = find_span(text, v) if role and v else None
                    if sp: roles.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': arg})
            history = []
            for t in m.get('previous_turns') or []:
                history += [('user', t.get('user_query', '')), ('system', t.get('response_text', ''))]
            row = {'input': text, 'source_id': m['example_id'], 'split': split, 'domain': root[1] if root else 'none', 'context': context_of(history),
                   'goal_types': types, 'roles': roles, 'refs': refs,
                   'original': {'targets': d['targets'], 'linguistic_phenomena': m.get('linguistic_phenomena'), 'context': m.get('context')}}
            b.add(row, m['example_id'], split == 'test')
    b.finish()

if __name__ == '__main__':
    main()
