# MultiWOZ 2.1 -> corpus-annotations/{train,eval}/multiwoz/ (README.md of the layer). Reads the downloaded data file
# imported/_downloads/multiwoz/MultiWOZ_2.1.zip (data.json, testListFile.txt). Mapping: corpus-annotations/mappings/multiwoz.json.
# The dialogues of testListFile -> eval/; train and validation -> train/.
#   python3 -I tools/corpus-annotations/multiwoz.py
import sys, os, json, re, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

M = mapping('multiwoz')

def main():
    b = Builder('multiwoz')
    z = zipfile.ZipFile(os.path.join(DOWNLOADS, 'multiwoz', 'MultiWOZ_2.1.zip'))
    test = set(z.open('MultiWOZ_2.1/testListFile.txt').read().decode().split())
    val = set(z.open('MultiWOZ_2.1/valListFile.txt').read().decode().split())
    data = json.load(z.open('MultiWOZ_2.1/data.json'))
    for did, d in data.items():
        split = 'test' if did in test else 'val' if did in val else 'train'
        history = []
        prev_requests = set()
        for k, t in enumerate(d['log']):
            text = re.sub(r'\s+', ' ', t.get('text') or '').strip()
            b.mark_group_turn(did, text)
            da = t.get('dialog_act') if isinstance(t.get('dialog_act'), dict) else {}
            if k % 2 == 0:
                types, roles = [], []
                for act, svs in da.items():
                    dom, a = act.split('-', 1)
                    ty = M['acts'].get(a)
                    if a == 'Inform' and any((dom, s) in prev_requests for s, v in svs): ty = M['inform_after_request']
                    if ty and ty not in types: types.append(ty)
                seen = set()
                toks = [(m.start(), m.end()) for m in re.finditer(r'\S+', t.get('text') or '')]
                for act, slot, value, w0, w1 in t.get('span_info') or []:
                    role = M['roles'].get(slot)
                    if not role or str(value).lower() in M['skip_values']: continue
                    sp = find_span(text, value)
                    if not sp: continue
                    if (sp, role) in seen: continue
                    seen.add((sp, role))
                    roles.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': act + '.' + slot})
                row = {'input': text, 'source_id': f'{did}#{k}', 'split': split, 'domain': '+'.join(sorted(set(a.split('-')[0] for a in da))) or 'none',
                       'context': context_of(history), 'goal_types': types, 'roles': roles, 'refs': [],
                       'original': {'dialog_act': da, 'span_info': t.get('span_info') or [], 'system_acts_before': sorted(prev_acts) if k else []}}
                if text: b.add(row, did, split == 'test')
                history.append(('user', text))
            else:
                prev_requests = set((act.split('-', 1)[0], s) for act, svs in da.items() if act.endswith('-Request') for s, v in svs)
                prev_acts = set(act + ('(' + ','.join(s for s, v in svs if s != 'none') + ')' if any(s != 'none' for s, v in svs) else '') for act, svs in da.items())
                history.append(('system', text))
    b.finish()

if __name__ == '__main__':
    main()
