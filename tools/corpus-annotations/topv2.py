# TOPv2 and the English part of the Multilingual Task-Oriented Dialog set (2019) -> corpus-annotations/{train,eval}/topv2/
# and .../fb-multilingual-2019/ (README.md of the layer). Reads the downloaded data files
# imported/_downloads/topv2/TOPv2_Dataset.zip (<domain>_{train,eval,test}.tsv; the low-resource splits repeat these rows)
# and imported/_downloads/fb-multilingual/multilingual_task_oriented_dialog_slotfilling.zip (en/{train,eval,test}-en.tsv).
# Mappings: corpus-annotations/mappings/topv2.json, fb-multilingual-2019.json. train and eval -> train/; test -> eval/.
# Single utterances: no context.
#   python3 -I tools/corpus-annotations/topv2.py
import sys, os, json, re, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

def parse(s):
    """[IN:X a [SL:Y b c ] ] -> ('IN', 'X', [children]); a child is a token string or a node."""
    toks = re.findall(r'\[[A-Z]+:[^\s\]]+|\]|[^\s\[\]]+', s)
    pos = 0
    def node():
        nonlocal pos
        kind, label = toks[pos][1:].split(':', 1); pos += 1
        kids = []
        while pos < len(toks) and toks[pos] != ']':
            if toks[pos].startswith('['): kids.append(node())
            else: kids.append(toks[pos]); pos += 1
        pos += 1
        return (kind, label, kids)
    return node() if toks and toks[0].startswith('[') else None

def words_of(n):
    return [w for k in n[2] for w in ([k] if isinstance(k, str) else words_of(k))]

def locate(text, ws, after=0):
    """The span of the parse's tokens in the utterance (spaces between tokens optional), or None."""
    if not ws: return None
    rx = re.compile(r'\s*'.join(re.escape(w) for w in ws), re.I)
    m = rx.search(text, after) or rx.search(text)
    return m.span() if m else None

def topv2():
    M = mapping('topv2')
    b = Builder('topv2')
    z = zipfile.ZipFile(os.path.join(DOWNLOADS, 'topv2', 'TOPv2_Dataset.zip'))
    for name in sorted(n for n in z.namelist() if re.fullmatch(r'[a-z]+_(train|eval|test)\.tsv', n)):
        domain, split = name[:-4].split('_')
        for i, row in enumerate(z.open(name).read().decode('utf8').splitlines()[1:]):
            cols = row.split('\t')
            if len(cols) < 3: continue
            text = re.sub(r'\s+', ' ', cols[1]).strip()
            tree = parse(cols[2])
            types, roles = [], []
            if tree and tree[0] == 'IN':
                t = M['intents'].get(tree[1])
                if t: types.append(t)
                at = 0
                for k in tree[2]:
                    if isinstance(k, str): continue
                    sp = locate(text, words_of(k), at)
                    if not sp: continue
                    at = sp[1]
                    role = M['roles'].get(k[1])
                    if role: roles.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': k[1]})
            r = {'input': text, 'source_id': f'{name}:{i + 2}', 'split': split, 'domain': domain, 'context': '',
                 'goal_types': types, 'roles': roles, 'refs': [], 'original': {'semantic_parse': cols[2]}}
            b.add(r, f'{name}:{i}', split == 'test')
    b.finish()

def fb():
    M = mapping('fb-multilingual-2019')
    b = Builder('fb-multilingual-2019')
    z = zipfile.ZipFile(os.path.join(DOWNLOADS, 'fb-multilingual', 'multilingual_task_oriented_dialog_slotfilling.zip'))
    for split in ('train', 'eval', 'test'):
        for i, row in enumerate(z.open(f'en/{split}-en.tsv').read().decode('utf8').splitlines()):
            cols = row.split('\t')
            if len(cols) < 3: continue
            raw = cols[2]
            text = re.sub(r'\s+', ' ', raw).strip()
            types = [M['intents'][cols[0]]] if M['intents'].get(cols[0]) else []
            roles, refs, slots = [], [], []
            for x in filter(None, cols[1].split(',')):
                a, e, label = x.split(':', 2)
                val = raw[int(a):int(e)]
                slots.append({'start': int(a), 'end': int(e), 'label': label, 'text': val})
                sp = find_span(text, re.sub(r'\s+', ' ', val).strip())
                if not sp: continue
                if M['roles'].get(label): roles.append({'role': M['roles'][label], 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': label})
                if M['refs'].get(label):
                    w = text[sp[0]:sp[1]]
                    refs.append({'kind': M['refs'][label], 'piece': text, 'word': w, 'n': 1 + len(re.findall(r'\b' + re.escape(w.lower()) + r'\b', text[:sp[0]].lower())),
                                 'start': sp[0], 'end': sp[1], 'refers': 'outside', 'where': 'session', 'antecedent': None, 'distance': 'unknown', 'type': 'reminder'})
            r = {'input': text, 'source_id': f'{split}-en.tsv:{i + 1}', 'split': split, 'domain': cols[0].split('/')[0], 'context': '',
                 'goal_types': types, 'roles': roles, 'refs': refs, 'original': {'intent': cols[0], 'slots': slots}}
            b.add(r, f'{split}:{i}', split == 'test')
    b.finish()

if __name__ == '__main__':
    topv2(); fb()
