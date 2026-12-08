# Taskmaster 1-4 -> corpus-annotations/train/taskmaster/ (README.md of the layer). Reads the downloaded data files
# imported/_downloads/taskmaster/TM-*/ (self-dialogs.json, woz-dialogs.json, data/*.json). Mapping:
# corpus-annotations/mappings/taskmaster.json. The official TM-1 split lists were not downloaded and TM-2..4 have none:
# everything goes to train/ (the dialogues of the held-out syntax/eval/nlu/taskmaster-1 turns are left out by the
# exclusions). A user turn with no labelled span and no API annotation is no row.
#   python3 -I tools/corpus-annotations/taskmaster.py
import sys, os, json, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

M = mapping('taskmaster')

def files():
    T = os.path.join(DOWNLOADS, 'taskmaster')
    yield 'tm1-self', os.path.join(T, 'TM-1-2019', 'self-dialogs.json')
    yield 'tm1-woz', os.path.join(T, 'TM-1-2019', 'woz-dialogs.json')
    for v, d in (('tm2', 'TM-2-2020'), ('tm3', 'TM-3-2020'), ('tm4', 'TM-4-2024')):
        for p in sorted(glob.glob(os.path.join(T, d, 'data', '*.json'))): yield v, p

def main():
    b = Builder('taskmaster')
    for version, path in files():
        for c in json.load(open(path)):
            cid, history = c['conversation_id'], []
            domain = version + '/' + (c.get('vertical') or re.sub(r'-\d+$', '', c.get('instruction_id', '')) or os.path.basename(path)[:-5])
            for u in c.get('utterances', []):
                raw = u.get('text') or ''
                text = re.sub(r'\s+', ' ', raw).strip()
                b.mark_group_turn(cid, text)
                if str(u.get('speaker', '')).upper() != 'USER':
                    history.append(('system', text)); continue
                roles, seen = [], set()
                for s in u.get('segments') or []:
                    for a in s.get('annotations') or []:
                        name = a['name']
                        parts = name.split('.')
                        if parts[-1] in M['status_suffixes']: name = '.'.join(parts[:-1])
                        role = M['roles'].get(name)
                        if not role: continue
                        sp = find_span(text, re.sub(r'\s+', ' ', s.get('text') or '').strip().rstrip(',.'))
                        if not sp or (sp, role) in seen: continue
                        seen.add((sp, role))
                        roles.append({'role': role, 'text': text[sp[0]:sp[1]], 'start': sp[0], 'end': sp[1], 'slot': name})
                original = {'segments': [{'text': s.get('text'), 'start': s.get('start_index'), 'end': s.get('end_index'), 'labels': [a['name'] for a in s.get('annotations') or []]} for s in u.get('segments') or []]}
                if u.get('annotations'): original['annotations'] = u['annotations']
                if not original['segments'] and not u.get('annotations'): history.append(('user', text)); continue
                row = {'input': text, 'source_id': f"{cid}#{u.get('index')}", 'split': '', 'domain': domain,
                       'context': context_of(history), 'goal_types': [], 'roles': roles, 'refs': [], 'original': original}
                if text: b.add(row, cid, False)
                history.append(('user', text))
    b.finish()

if __name__ == '__main__':
    main()
