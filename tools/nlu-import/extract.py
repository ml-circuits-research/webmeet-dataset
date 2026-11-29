# Reads the downloaded public corpora (data files only, never their code) and writes one JSON line per English user
# message: {text, split, group, domain, tag}. `group` is the dialogue (or session, or source entry) the message belongs
# to, so that held-out and training rows can be split by whole dialogue; `domain` is used to sample evenly.
#   python3 -I tools/nlu-import/extract.py <downloads dir> <out dir> [source ...]
# Sources: massive presto smcalflow mtop banking77 nvbench magicbrush taskmaster multiwoz treedst topv2 fb-multilingual nlupp
import json, sys, os, re, csv, io, zipfile, tarfile, glob

downloads, out_dir = sys.argv[1], sys.argv[2]
wanted = sys.argv[3:]
os.makedirs(out_dir, exist_ok=True)
P = lambda *parts: os.path.join(downloads, *parts)


def massive():
    t = tarfile.open(P('massive', 'amazon-massive-dataset-1.0.tar.gz'))
    for line in t.extractfile('1.0/data/en-US.jsonl'):
        d = json.loads(line)
        yield {'text': d['utt'], 'split': d['partition'], 'group': 'massive-' + d['id'], 'domain': d['scenario'], 'tag': d['intent']}


def presto():
    z = zipfile.ZipFile(P('presto', 'presto_v1.zip'))
    for name in ('presto_train.jsonl', 'presto_dev.jsonl', 'presto_test.jsonl'):
        with z.open(name) as f:
            for line in f:
                d = json.loads(line)
                m = d['metadata']
                if m.get('locale') != 'en-US': continue
                intent = re.split(r'[\s(]', d['targets'].strip(), maxsplit=1)[0]
                yield {'text': d['inputs'], 'split': m.get('split'), 'group': 'presto-' + m['example_id'], 'domain': intent,
                       'tag': (m.get('linguistic_phenomena') or 'none') + '/' + (m.get('context') or '')}


SMCAL_APIS = [('weather', r'Weather'), ('people', r'FindManager|FindTeamOf|FindReports|PersonFromRecipient|RecipientWithNameLike.*\)\)\)\s*$'),
              ('delete', r'DeleteCommitEventWrapper|DeletePreflight'), ('update', r'UpdateCommitEventWrapper|UpdatePreflight'),
              ('create', r'CreateCommitEventWrapper|CreatePreflight'), ('places', r'FindPlace|PlaceHasFeature'),
              ('find', r'FindEventWrapperWithDefaults|FindNumNextEvent|EventOnDate|FindLastEvent'), ('time', r'Today|Now|DayOfWeek')]


def smcalflow():
    t = tarfile.open(P('smcalflow', 'smcalflow-v1.0.full.data.tgz'))
    for split in ('train', 'valid'):
        for line in t.extractfile(f'./{split}.dataflow_dialogues.jsonl'):
            d = json.loads(line)
            for turn in d['turns']:
                if turn.get('skip'): continue
                lisp = turn.get('lispress', '')
                domain = next((name for name, rx in SMCAL_APIS if re.search(rx, lisp)), 'other')
                yield {'text': turn['user_utterance']['original_text'], 'split': split, 'group': 'smcalflow-' + d['dialogue_id'],
                       'domain': domain, 'tag': 'turn' + str(turn['turn_index'])}


def mtop():
    z = zipfile.ZipFile(P('mtop', 'mtop.zip'))
    for split in ('train', 'eval', 'test'):
        for row in z.open(f'mtop/en/{split}.txt').read().decode('utf8').splitlines():
            cols = row.split('\t')
            if len(cols) < 6: continue
            yield {'text': cols[3], 'split': split, 'group': 'mtop-' + cols[0], 'domain': cols[4], 'tag': cols[1]}


def banking77():
    for split in ('train', 'test'):
        with open(P('banking77', split + '.csv'), newline='') as f:
            for i, row in enumerate(csv.DictReader(f)):
                yield {'text': row['text'], 'split': split, 'group': f'banking77-{split}-{i}', 'domain': row['category'], 'tag': ''}


def nvbench():
    d = json.load(open(P('nvbench', 'NVBench.json')))
    for key, entry in d.items():
        for k, q in enumerate(entry.get('nl_queries', [])):
            yield {'text': q, 'split': '', 'group': 'nvbench-' + key, 'domain': entry.get('chart', ''), 'tag': entry.get('hardness', '') + '/' + str(k)}


def magicbrush():
    for line in open(P('magicbrush', 'rows.jsonl')):
        d = json.loads(line)
        first = (d['instruction'].strip().split() or [''])[0].lower()
        yield {'text': d['instruction'], 'split': d['split'], 'group': 'magicbrush-' + d['img_id'], 'domain': first, 'tag': 'turn' + str(d['turn_index'])}


def taskmaster():
    def turns(path, version, domain_of):
        for conv in json.load(open(path)):
            for u in conv.get('utterances', []):
                if str(u.get('speaker', '')).upper() != 'USER': continue
                yield {'text': u.get('text', ''), 'split': '', 'group': 'taskmaster-' + conv['conversation_id'], 'domain': version + '/' + domain_of(conv), 'tag': version}
    yield from turns(P('taskmaster', 'TM-1-2019', 'self-dialogs.json'), 'tm1-self', lambda c: re.sub(r'-\d+$', '', c.get('instruction_id', '')))
    yield from turns(P('taskmaster', 'TM-1-2019', 'woz-dialogs.json'), 'tm1-woz', lambda c: re.sub(r'-\d+$', '', c.get('instruction_id', '')))
    for path in sorted(glob.glob(P('taskmaster', 'TM-2-2020', 'data', '*.json'))):
        name = os.path.basename(path)[:-5]
        yield from turns(path, 'tm2', lambda c, name=name: name)
    for path in sorted(glob.glob(P('taskmaster', 'TM-3-2020', 'data', '*.json'))):
        yield from turns(path, 'tm3', lambda c: c.get('vertical', ''))
    for path in sorted(glob.glob(P('taskmaster', 'TM-4-2024', 'data', '*.json'))):
        yield from turns(path, 'tm4', lambda c: c.get('vertical', ''))


def multiwoz():
    z = zipfile.ZipFile(P('multiwoz', 'MultiWOZ_2.1.zip'))
    test = set(z.open('MultiWOZ_2.1/testListFile.txt').read().decode().split())
    val = set(z.open('MultiWOZ_2.1/valListFile.txt').read().decode().split())
    data = json.load(z.open('MultiWOZ_2.1/data.json'))
    for did, d in data.items():
        domains = sorted(k for k, v in d.get('goal', {}).items() if v and k not in ('message', 'topic'))
        for k, turn in enumerate(d['log']):
            if k % 2: continue
            yield {'text': turn['text'], 'split': 'test' if did in test else 'val' if did in val else 'train', 'group': 'multiwoz-' + did,
                   'domain': '+'.join(domains) or 'none', 'tag': 'turn' + str(k // 2)}


def treedst():
    z = zipfile.ZipFile(P('treedst', 'treedst.zip'))
    for split in ('train', 'dev', 'test'):
        for line in z.open(f'dataset/{split}_dst.json'):   # JSON Lines: one session per line
            if not line.strip(): continue
            s = json.loads(line)
            for k, turn in enumerate(s.get('turns', [])):
                state = turn.get('target_dialog_state') or {}
                user = next((c for c in state.get('children', []) if c.get('name') == 'user'), {})
                domain = '+'.join(sorted({c.get('name', '') for c in user.get('children', [])})) or 'none'
                yield {'text': turn.get('utterance', ''), 'split': split, 'group': 'treedst-' + s['session_id'], 'domain': domain, 'tag': 'turn' + str(k)}


def topv2():
    z = zipfile.ZipFile(P('topv2', 'TOPv2_Dataset.zip'))
    for name in sorted(n for n in z.namelist() if re.fullmatch(r'[a-z]+_(train|eval|test)\.tsv', n)):
        domain, split = name[:-4].split('_')
        for i, row in enumerate(z.open(name).read().decode('utf8').splitlines()[1:]):
            cols = row.split('\t')
            if len(cols) < 2: continue
            yield {'text': cols[1], 'split': split, 'group': f'topv2-{name}-{i}', 'domain': domain, 'tag': ''}


def fb_multilingual():
    z = zipfile.ZipFile(P('fb-multilingual', 'multilingual_task_oriented_dialog_slotfilling.zip'))
    for split in ('train', 'eval', 'test'):
        for i, row in enumerate(z.open(f'en/{split}-en.tsv').read().decode('utf8').splitlines()):
            cols = row.split('\t')
            if len(cols) < 3: continue
            yield {'text': cols[2], 'split': split, 'group': f'fb-multilingual-{split}-{i}', 'domain': cols[0].split('/')[0], 'tag': cols[0]}


def nlupp():
    for domain in ('banking', 'hotels'):
        for path in sorted(glob.glob(P('nlupp', domain, 'fold*.json'))):
            for i, d in enumerate(json.load(open(path))):
                yield {'text': d.get('text', ''), 'split': os.path.basename(path)[:-5], 'group': f'nlupp-{domain}-{os.path.basename(path)[:-5]}-{i}', 'domain': domain, 'tag': ''}


def clinc150():   # every variant of oos-eval (full, small, imbalanced, oos_plus); not the Wikipedia sentences
    for variant in ('data_full', 'data_small', 'data_imbalanced', 'data_oos_plus'):
        for split, rows in json.load(open(P('clinc150', variant + '.json'))).items():
            for i, (text, intent) in enumerate(rows):
                yield {'text': text, 'split': split, 'group': f'clinc150-{variant}-{split}-{i}', 'domain': intent, 'tag': variant}


def sgd():   # user turns of every dialogue of train, dev and test
    for split in ('train', 'dev', 'test'):
        for path in sorted(glob.glob(P('sgd', split, 'dialogues_*.json'))):
            for d in json.load(open(path)):
                for k, turn in enumerate(d.get('turns', [])):
                    if turn.get('speaker') != 'USER': continue
                    yield {'text': turn.get('utterance', ''), 'split': split, 'group': 'sgd-' + d['dialogue_id'],
                           'domain': '+'.join(sorted(d.get('services', []))) or 'none', 'tag': 'turn' + str(k)}


def snips():   # the 2017 custom intent engines (train, train_full, validate) and the 2016 built-in intents
    for path in sorted(glob.glob(P('snips', 'custom', '*.json'))):
        for intent, rows in json.load(open(path, encoding='utf-8', errors='replace')).items():
            for i, row in enumerate(rows):
                yield {'text': ''.join(part.get('text', '') for part in row.get('data', [])), 'split': os.path.basename(path)[:-5],
                       'group': f'snips-{os.path.basename(path)[:-5]}-{i}', 'domain': intent, 'tag': 'nlu-benchmark'}
    d = json.load(open(P('snips', 'builtin', 'benchmark_data.json')))
    for domain in d.get('domains', []):
        for intent in domain.get('intents', []):
            for i, q in enumerate(intent.get('queries', [])):
                yield {'text': q.get('text', ''), 'split': '', 'group': f"snips-builtin-{intent.get('name')}-{i}", 'domain': intent.get('name', ''), 'tag': 'built-in-intents'}


def generated():   # imported/_generate/<topic>/*.txt written by language models (not real user data); rejected-scripted/ is left out
    root = os.path.join(os.path.dirname(os.path.abspath(downloads)), '_generate')
    for topic in sorted(os.listdir(root)):
        folder = os.path.join(root, topic)
        if not os.path.isdir(folder) or topic == 'rejected-scripted': continue
        for path in sorted(glob.glob(os.path.join(folder, '*.txt'))):
            if os.path.basename(path).startswith('prompt'): continue
            for i, line in enumerate(open(path, encoding='utf-8', errors='replace')):
                yield {'text': line, 'split': '', 'group': f'generated-{topic}-{os.path.basename(path)}-{i}', 'domain': topic, 'tag': os.path.basename(path)}


SOURCES = {'clinc150': clinc150, 'sgd': sgd, 'snips': snips, 'generated': generated, 'massive': massive, 'presto': presto, 'smcalflow': smcalflow, 'mtop': mtop, 'banking77': banking77, 'nvbench': nvbench,
           'magicbrush': magicbrush, 'taskmaster': taskmaster, 'multiwoz': multiwoz, 'treedst': treedst, 'topv2': topv2,
           'fb-multilingual': fb_multilingual, 'nlupp': nlupp}
for name in wanted or SOURCES:
    n = 0
    with open(os.path.join(out_dir, name + '.jsonl'), 'w') as out:
        for rec in SOURCES[name]():
            rec['text'] = re.sub(r'\s+', ' ', str(rec['text'] or '')).strip()
            if not rec['text']: continue
            out.write(json.dumps(rec, ensure_ascii=False) + '\n'); n += 1
    print(name, n, flush=True)
