# TreeDST -> corpus-annotations/{train,eval}/treedst/ (README.md of the layer). Reads the downloaded data file
# imported/_downloads/treedst/treedst.zip (never the source's code). Mapping: corpus-annotations/mappings/treedst.json.
# train and dev -> train/; test -> eval/. The corpus has no system texts (only system acts): the context holds the earlier
# user turns, the system acts stay in `original`.
#   python3 -I tools/corpus-annotations/treedst.py
import sys, os, json, re, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

M = mapping('treedst')
ANAPHORS = set(M['anaphor_words'])
SKIP = [tuple(p.split()) for p in M.get('anaphor_skip', [])]

def anaphor_candidates(tokens):
    """The anaphoric words of a turn, less those inside a pair of anaphor_skip ('is there', 'this morning')."""
    out = []
    for i, t in enumerate(tokens):
        if t[0] not in ANAPHORS: continue
        prev, nxt = tokens[i - 1][0] if i else None, tokens[i + 1][0] if i + 1 < len(tokens) else None
        if (prev, t[0]) in SKIP or (t[0], nxt) in SKIP: continue
        out.append(t)
    return out

def flat(n, path=()):
    p = path + (n['name'],)
    if not n['children']: yield p
    for c in n['children']: yield from flat(c, p)

def paths(tree):
    return set(p[2:] for p in flat(tree)) if tree else set()   # without Root/user (or Root/system)

def slot_of(p):
    """(domain, method, slot, leaves) of a state path domain/method/object/equals/slot/..., or None."""
    if len(p) > 4 and p[2] == 'object' and p[3] == 'equals': return p[0], p[1], p[4], p[5:]
    return None

def leaf_spans(text, values):
    out = []
    for v in values:
        if v in M['skip_values'] or not v.strip(): continue
        m = re.search(r'(?<![\w])' + re.escape(v) + r'(?![\w])', text, re.I)
        if m: out.append(m.span())
    return sorted(set(out))

def toks(text):
    return [(m.group(0).lower(), m.start(), m.end()) for m in re.finditer(r"[^\W_]+(?:['’][^\W_]+)?", text)]

def main():
    b = Builder('treedst')
    z = zipfile.ZipFile(os.path.join(DOWNLOADS, 'treedst', 'treedst.zip'))
    for split in ('train', 'dev', 'test'):
        for line in z.open(f'dataset/{split}_dst.json'):
            if not line.strip(): continue
            s = json.loads(line)
            sid = s['session_id']
            history, introduced = [], {}   # introduced: domain -> index in history of the turn that first added it
            for k, t in enumerate(s['turns']):
                text = re.sub(r'\s+', ' ', t.get('utterance') or '').strip()
                b.mark_group_turn(sid, text)
                before, after = paths(t.get('input_dialog_state')), paths(t.get('target_dialog_state'))
                new, gone = sorted(after - before), sorted(before - after)
                sys_paths = [p[1:] for a in t.get('input_system_acts') or [] for p in flat(a['paths'])]   # system/<act>/...
                prompted = set()
                for p in sys_paths:
                    if len(p) > 6 and p[1] == 'prompt' and p[4] == 'object' and p[5] == 'equals': prompted.add((p[2], p[3], p[6]))
                informed = [p for p in sys_paths if len(p) > 1 and p[1] == 'inform']
                held_slots = {}
                for p in before:
                    sl = slot_of(p)
                    if sl: held_slots.setdefault(sl[:3], set()).add(p)
                types, roles, refs = [], [], []
                def add_type(x):
                    if x and x not in types: types.append(x)
                dm_before = set(p[:2] for p in before)
                by_slot = {}
                for p in new:
                    if 'confirmation' in p:
                        add_type(M['confirmation'].get(p[-1])); continue
                    if len(p) >= 2 and p[:2] not in dm_before: add_type(M['methods'].get(p[1]))
                    sl = slot_of(p)
                    if not sl: continue
                    d, m, slot, rest = sl
                    if (d, m) in dm_before:
                        if (d, m, slot) in prompted: add_type(M['prompt_answer'])
                        elif (d, m, slot) in held_slots: add_type(M['changed_value'])
                    by_slot.setdefault((d, m, slot), []).append(rest)
                    if 'reference' in p:
                        i = p.index('reference')
                        rtype = p[i + 1] if i + 1 < len(p) else '?'
                        e = {'kind': 'reference', 'type': rtype, 'slot': slot, 'piece': text, 'refers': 'outside', 'path': '/'.join(p)}
                        cands = anaphor_candidates(toks(text))
                        if len(cands) == 1:
                            w, s0, e0 = cands[0]
                            e.update({'word': w, 'n': 1 + sum(1 for x in toks(text) if x[0] == w and x[1] < s0), 'start': s0, 'end': e0, 'word_by': 'the one anaphoric word of the turn'})
                        else:
                            e['word'] = None
                            if cands: e['candidates'] = sorted(set(c[0] for c in cands))
                        if rtype == 'system':
                            vals = [x[-1] for x in informed if len(x) > 6]
                            e.update({'where': 'system-reply', 'antecedent': ' | '.join(dict.fromkeys(vals)) or None, 'antecedent_turn': None, 'distance': 'previous-turn',
                                      'antecedent_by': 'the values the system informed just before (its acts; the corpus has no system text)'})
                        elif rtype not in introduced and rtype in set(x[0] for x in new):
                            e.update({'refers': 'same', 'where': 'piece', 'antecedent': rtype, 'antecedent_turn': 0, 'distance': 'in-piece',
                                      'antecedent_by': 'this turn adds the domain it refers to (no span marked)'})
                        elif rtype in introduced:
                            back = len(history) - introduced[rtype]
                            e.update({'where': 'context', 'antecedent': history[introduced[rtype]], 'antecedent_turn': back,
                                      'distance': 'previous-turn' if back == 1 else 'earlier-turn', 'antecedent_by': 'the earlier user turn that first added this domain to the state'})
                        else:
                            e.update({'where': 'session', 'antecedent': None, 'antecedent_turn': None, 'distance': 'unknown'})
                        refs.append(e)
                if not new and gone: add_type(M['changed_value'])
                for (d, m, slot), rests in by_slot.items():
                    role = M['roles'].get(slot)
                    if not role: continue
                    sp = leaf_spans(text, [r[-1] for r in rests if r and r[-1] != 'reference' and 'reference' not in r])
                    if not sp: continue
                    groups = [list(sp[0])]
                    for a, c in sp[1:]:
                        if a - groups[-1][1] <= 4: groups[-1][1] = max(groups[-1][1], c)
                        else: groups.append([a, c])
                    for a, c in groups: roles.append({'role': role, 'text': text[a:c], 'start': a, 'end': c, 'slot': f'{d}.{m}.{slot}'})
                for p in new:
                    if len(p) >= 2 and p[0] not in introduced: introduced[p[0]] = len(history)
                row = {'input': text, 'source_id': f'{sid}#{k}', 'split': split, 'domain': '+'.join(sorted(set(p[0] for p in new))) or 'none',
                       'context': context_of([('user', h) for h in history]), 'goal_types': types, 'roles': roles, 'refs': refs,
                       'original': {'added': ['/'.join(p) for p in new], 'removed': ['/'.join(p) for p in gone], 'system_acts': ['/'.join(p) for p in sys_paths]}}
                if text: b.add(row, sid, split == 'test')
                history.append(text)
    b.finish()

if __name__ == '__main__':
    main()
