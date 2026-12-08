# SGD (Schema-Guided Dialogue) -> corpus-annotations/{train,eval}/sgd/ (README.md of the layer). Reads the downloaded data
# files imported/_downloads/sgd/{train,dev,test}/dialogues_*.json. Mapping: corpus-annotations/mappings/sgd.json.
# train and dev -> train/; test -> eval/. The cumulative dialogue state (state.slot_values) is left out of `original` for size.
#   python3 -I tools/corpus-annotations/sgd.py
import sys, os, json, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

M = mapping('sgd')

def main():
    b = Builder('sgd')
    for split in ('train', 'dev', 'test'):
        for path in sorted(glob.glob(os.path.join(DOWNLOADS, 'sgd', split, 'dialogues_*.json'))):
            for d in json.load(open(path)):
                did, history, sys_actions = d['dialogue_id'], [], []
                for k, t in enumerate(d['turns']):
                    raw = t.get('utterance') or ''
                    text = re.sub(r'\s+', ' ', raw).strip()
                    b.mark_group_turn(did, text)
                    if t['speaker'] != 'USER':
                        sys_actions = [a for f in t['frames'] for a in f['actions']]
                        history.append(('system', text)); continue
                    requested = set(a['slot'] for a in sys_actions if a['act'] == 'REQUEST')
                    offered = {}
                    for a in sys_actions:
                        if a['act'] in ('CONFIRM', 'OFFER'): offered.setdefault(a['slot'], set()).update(v.lower() for v in a['values'])
                    types, roles = [], []
                    def add(x):
                        if x and x not in types: types.append(x)
                    for f in t['frames']:
                        for a in f['actions']:
                            if a['act'] == 'INFORM_INTENT': add(M['inform_intent'].get(a['values'][0] if a['values'] else ''))
                            elif a['act'] == 'INFORM':
                                if a['slot'] in requested: add(M['inform_after_request'])
                                elif a['slot'] in offered and not set(v.lower() for v in a['values']) & offered[a['slot']]: add(M['inform_after_confirm_other_value'])
                            else: add(M['acts'].get(a['act']))
                        for s in f['slots']:
                            role = M['roles'].get(s['slot'])
                            if not role: continue
                            # the offsets count in the raw utterance; the input collapses spaces: find the same words again
                            val = raw[s['start']:s['exclusive_end']]
                            sp = find_span(text, re.sub(r'\s+', ' ', val).strip())
                            if sp: roles.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': f['service'] + '.' + s['slot']})
                    original = [{'service': f['service'], 'actions': [{'act': a['act'], 'slot': a['slot'], 'values': a['values']} for a in f['actions']],
                                 'slots': f['slots'], 'state': {k: v for k, v in (f.get('state') or {}).items() if k != 'slot_values'}} for f in t['frames']]
                    row = {'input': text, 'source_id': f'{did}#{k}', 'split': split, 'domain': '+'.join(sorted(f['service'] for f in t['frames'])) or 'none',
                           'context': context_of(history), 'goal_types': types, 'roles': roles, 'refs': [],
                           'original': {'frames': original, 'system_actions_before': [{'act': a['act'], 'slot': a['slot'], 'values': a['values']} for a in sys_actions]}}
                    if text: b.add(row, did, split == 'test')
                    history.append(('user', text))
    b.finish()

if __name__ == '__main__':
    main()
