# SMCalFlow 1.0 -> corpus-annotations/{train,eval}/smcalflow/ (README.md of the layer). Reads the downloaded data file
# imported/_downloads/smcalflow/smcalflow-v1.0.full.data.tgz (never the source's code). Mapping:
# corpus-annotations/mappings/smcalflow.json. The train dialogues -> train/; the validation dialogues (the public
# evaluation split; the test split is not public) -> eval/.
#   python3 -I tools/corpus-annotations/smcalflow.py
import sys, os, json, re, tarfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from lispress import parse, walk

M = mapping('smcalflow')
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

def number_span(text, v):
    v = re.sub(r'\.0$', '', v)
    m = re.search(r'(?<![\d.])' + re.escape(v) + r'(?![\d])', text)
    return (m.start(), m.end()) if m else None

def roles_of(text, tree):
    out, seen = [], set()
    for node, path in walk(tree):
        if node[0] == 'call' and node[1] in M['time_calls']:
            m = re.search(r'\b' + re.escape(M['time_calls'][node[1]]) + r'\b', text, re.I)
            if m and (m.span(), 'time') not in seen:
                seen.add((m.span(), 'time'))
                out.append({'role': 'time', 'text': m.group(0), 'start': m.start(), 'end': m.end(), 'slot': node[1], 'value_kind': 'call'})
            continue
        if node[0] != 'lit' or node[1] not in M['literal_kinds']: continue
        role, by = None, None
        for kind, name in reversed(path):              # a call of role_calls nearest above wins
            if kind == 'call' and name in M['role_calls']: role, by = M['role_calls'][name], name; break
        if not role:
            for kind, name in path:                    # else the outermost mapped keyword
                if kind == 'kw' and name in M['roles']: role, by = M['roles'][name], ':' + name; break
                if kind == 'call' and name in M['roles']: role, by = M['roles'][name], name; break
        if not role: continue
        v = node[2]
        sp = number_span(text, v) if node[1] == 'Number' else find_span(text, v)
        if not sp or (sp, role) in seen: continue
        seen.add((sp, role))
        out.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': by, 'value_kind': node[1]})
    return out

def head_of(n):
    return n[1] if n[0] == 'call' else n[0]

def refs_of(text, tree, history):
    out = []
    lower = text.lower()
    toks = [(m.group(0).lower(), m.start(), m.end()) for m in re.finditer(r"[^\W_]+(?:['’][^\W_]+)?", text)]
    for node, path in walk(tree):
        if node[0] != 'call' or node[1] != 'refer' or not node[2]: continue
        arg = node[2][0]
        key = head_of(arg)
        if key == 'extensionConstraint' and arg[0] == 'call' and arg[2]: key = 'extensionConstraint/' + head_of(arg[2][0])
        spec = M['refs'].get(key)
        e = {'kind': spec['kind'] if spec else 'refer', 'type': spec['type'] if spec else key, 'piece': text, 'refer': key, 'refers': 'outside', 'where': 'context'}
        if e['kind'] == 'name':
            name = next((n[2] for n, _ in walk([arg]) if n[0] == 'lit' and n[1] == 'PersonName'), None)
            sp = find_span(text, name)
            e.update({'word': text[sp[0]:sp[1]] if sp else name, 'where': 'contacts'})
            if sp: e.update({'start': sp[0], 'end': sp[1]})
            e['antecedent'] = None
        else:
            cands = anaphor_candidates(toks)
            if e['kind'] == 'reference' and len(cands) == 1:
                w, s, en = cands[0]
                e.update({'word': w, 'n': 1 + sum(1 for t in toks if t[0] == w and t[1] < s), 'start': s, 'end': en, 'word_by': 'the one anaphoric word of the turn'})
            else:
                e['word'] = None
                if cands: e['candidates'] = sorted(set(c[0] for c in cands))
            # the antecedent: the source resolves by salience and marks no turn; the agent's last message that described
            # an entity (for 'action': the agent's last message, its proposal)
            back = None
            for k in range(len(history) - 1, -1, -1):
                role, msg, ents = history[k]
                if role == 'system' and (e['kind'] == 'action' or ents): back = len(history) - k; break
            e['antecedent'] = history[-back][1] if back else None
            e['antecedent_turn'] = back
            e['antecedent_by'] = 'salience: the last agent message' + ('' if e['kind'] == 'action' else ' that described an entity')
            e['distance'] = 'previous-turn' if back == 1 else 'earlier-turn' if back else 'unknown'
            if not back: e['where'] = 'session'
        out.append(e)
    return out

def acts_of(lisp, tree):
    heads = set(n[1] for n, _ in walk(tree) if n[0] == 'call')
    tops = []
    for n in tree:
        stack = [n]
        while stack:
            x = stack.pop()
            if x[0] != 'call': continue
            if x[1] in ('do', 'let', ''): stack.extend(x[2]); continue
            if x[1] == 'Yield':
                for k in x[2]:
                    if k[0] == 'call' and k[1] == 'Execute':
                        for kk in k[2]:
                            if kk[0] == 'call': tops.append(kk[1])
                    elif k[0] == 'call': tops.append(k[1])
            else: tops.append(x[1])
    types = []
    for r in M['acts']:
        hit = ('function' in r and r['function'] in heads) or ('top' in r and r['top'] in tops)
        if hit:
            for t in r['types']:
                if t not in types: types.append(t)
    for a, b in M['precedence']:
        if a in types and b in types: types.remove(b)
    return types, next((r.get('function') or r.get('top') for r in M['acts'] if r.get('function') in heads or r.get('top') in tops), 'other')

def main():
    b = Builder('smcalflow')
    t = tarfile.open(os.path.join(DOWNLOADS, 'smcalflow', 'smcalflow-v1.0.full.data.tgz'))
    for split in ('train', 'valid'):
        for line in t.extractfile(f'./{split}.dataflow_dialogues.jsonl'):
            d = json.loads(line)
            history = []   # (role, text, described entities)
            for tu in d['turns']:
                text = re.sub(r'\s+', ' ', tu['user_utterance']['original_text']).strip()
                agent = re.sub(r'\s+', ' ', tu['agent_utterance']['original_text']).strip()
                b.mark_group_turn(d['dialogue_id'], text); b.mark_group_turn(d['dialogue_id'], agent)
                if not tu.get('skip') and text:
                    lisp = tu['lispress']
                    try: tree = parse(lisp)
                    except Exception: tree = []
                    types, dom = acts_of(lisp, tree)
                    row = {'input': text, 'source_id': f"{d['dialogue_id']}#{tu['turn_index']}", 'split': split, 'domain': dom,
                           'context': context_of([(r, m) for r, m, _ in history]), 'goal_types': types,
                           'roles': roles_of(text, tree), 'refs': refs_of(text, tree, history),
                           'original': {'lispress': lisp, 'program_execution_oracle': tu.get('program_execution_oracle')}}
                    b.add(row, d['dialogue_id'], split == 'valid')
                history.append(('user', text, []))
                history.append(('system', agent, tu['agent_utterance'].get('described_entities') or []))
    b.finish()

if __name__ == '__main__':
    main()
