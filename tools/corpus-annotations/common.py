# Shared parts of the corpus-annotations builders (corpus-annotations/README.md): the row format, the exclusions, the
# mapping tables, the file writer. Every builder reads downloaded DATA files only (imported/_downloads/), never their code.
#   import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import *
import csv, json, os, re, unicodedata, collections, glob

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
LAYER = os.path.join(ROOT, 'corpus-annotations')
DOWNLOADS = os.path.join(ROOT, 'imported', '_downloads')
WORK = os.path.join(ROOT, 'imported', '_work', 'corpus-annotations')
COLUMNS = ['input', 'source_id', 'context', 'split', 'domain', 'goal_types', 'roles', 'refs', 'original']
CONTEXT_MESSAGES = 6          # the last messages of the session kept in `context`
CONTEXT_CHARS = 400           # a longer context message is cut, ending with " […]"
ROWS_PER_FILE = 100
GENERIC_DIALOGUES = 3     # see Builder.mark_group_turn
csv.field_size_limit(1 << 30)

_nonword = re.compile(r'[\W_]+')
def loose(text):
    """The normal form of the exclusions: NFKC, lower case, letters and digits only, single spaces (as tools/layers.mjs)."""
    return _nonword.sub(' ', unicodedata.normalize('NFKC', str(text)).lower()).strip()

def words(text):
    return re.findall(r"[^\W_]+(?:['’][^\W_]+)*", str(text))

def load_set(name):
    path = os.path.join(WORK, name)
    if not os.path.exists(path):
        raise SystemExit(f'{path} missing: run node tools/corpus-annotations/texts.mjs first')
    return set(line.rstrip('\n') for line in open(path, encoding='utf8') if line.strip())

def mapping(source):
    """The mapping table of a source (corpus-annotations/mappings/<source>.json): source label -> our terms."""
    return json.load(open(os.path.join(LAYER, 'mappings', source + '.json'), encoding='utf8'))

def context_of(messages):
    """messages: [(role, text)] oldest first, role 'user' or 'system'. The semantic-goal context format: messages
    separated by an empty line, a system message starts with 'response: '; the last CONTEXT_MESSAGES only."""
    out = []
    for role, text in messages[-CONTEXT_MESSAGES:]:
        text = re.sub(r'\s+', ' ', str(text or '')).strip()
        if not text: continue
        if len(text) > CONTEXT_CHARS: text = text[:CONTEXT_CHARS].rstrip() + ' […]'
        out.append(('response: ' + text) if role == 'system' else text)
    return '\n\n'.join(out)

def span(text, start, end, **extra):
    d = {'text': text[start:end], 'start': start, 'end': end}
    d.update(extra)
    return d

def find_span(text, value, after=0):
    """The first place of value in text (case-insensitive), as (start, end), or None."""
    if not value: return None
    i = text.lower().find(str(value).lower(), after)
    if i < 0 and after: i = text.lower().find(str(value).lower())
    return (i, i + len(str(value))) if i >= 0 else None

def dumps(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))

class Builder:
    """Collects the rows of one source, applies the exclusions, writes train/<source>/ and eval/<source>/.
    add(row, group, heldout_split): row is a dict of COLUMNS (goal_types/roles/refs/original as Python values);
    group is the dialogue (a train dialogue with a held-out turn of 3 words or more is left out whole);
    heldout_split True puts the row in eval/ when its input is no training text anywhere."""
    def __init__(self, source, turn_texts=None):
        self.source = source
        self.held, self.trained = load_set('held-out.txt'), load_set('trained.txt')
        # the other sources of this layer, as they stand on disk: their eval inputs are held out, their train inputs are
        # training texts (so the rule holds across sources whatever the order of the builds)
        for part, target in (('eval', self.held), ('train', self.trained)):
            for f in glob.glob(os.path.join(LAYER, part, '*', '*.csv')):
                if os.path.basename(os.path.dirname(f)) == source: continue
                with open(f, newline='', encoding='utf8') as fh:
                    r = csv.reader(fh); next(r, None)
                    for row in r:
                        if row and row[0]: target.add(loose(row[0]))
        self.rows = []
        self.bad_groups = set()
        self.held_hits = collections.defaultdict(set)   # held-out text -> the dialogues that say it
        self.counts = collections.Counter()

    def mark_group_turn(self, group, text):
        """Every turn of a dialogue (user or system) is shown here. A held-out turn of 3+ words that is said in fewer than
        GENERIC_DIALOGUES dialogues of the source drops its dialogues whole (a dialogue is held out or trained, never
        both); a held-out text said in many dialogues ("thank you very much", "the second one") identifies no dialogue:
        only its own rows are left out."""
        if len(words(text)) >= 3:
            k = loose(text)
            if k in self.held: self.held_hits[k].add(group)

    def add(self, row, group, heldout_split):
        if not str(row.get('input', '')).strip(): return
        has = any(row.get(k) for k in ('goal_types', 'roles', 'refs')) or row.get('original')
        if not has: self.counts['no annotation'] += 1; return
        self.rows.append((row, group, heldout_split))

    def finish(self):
        for k, groups in self.held_hits.items():
            if len(groups) < GENERIC_DIALOGUES: self.bad_groups.update(groups)
            else: self.counts['held-out texts said in many dialogues (rows only left out)'] += 1
        train_inputs = set(loose(r['input']) for r, g, h in self.rows if not h)
        train, ev, seen_eval = [], [], set()
        for row, group, h in self.rows:
            k = loose(row['input'])
            if h:
                if k in self.trained or k in train_inputs: self.counts['test split: text also a training text (left out)'] += 1; continue
                if k in seen_eval: self.counts['test split: repeated text (left out)'] += 1; continue
                seen_eval.add(k); ev.append(row)
            else:
                if group in self.bad_groups: self.counts['train: dialogue with a held-out turn (left out)'] += 1; continue
                if k in self.held: self.counts['train: held-out text (left out)'] += 1; continue
                if k in seen_eval: self.counts['train: text of this eval (left out)'] += 1; continue
                train.append(row)
        self.write('train', train)
        self.write('eval', ev)
        stats = self.stats(train, ev)
        os.makedirs(WORK, exist_ok=True)
        json.dump(stats, open(os.path.join(WORK, self.source + '.stats.json'), 'w'), indent=1, ensure_ascii=False)
        print(json.dumps({k: stats[k] for k in ('source', 'train', 'eval', 'left_out')}, ensure_ascii=False))
        return stats

    def write(self, part, rows):
        folder = os.path.join(LAYER, part, self.source)
        for old in glob.glob(os.path.join(folder, '*.csv')): os.remove(old)
        if not rows: return
        os.makedirs(folder, exist_ok=True)
        for n in range(0, len(rows), ROWS_PER_FILE):
            with open(os.path.join(folder, '%04d.csv' % (n // ROWS_PER_FILE + 1)), 'w', newline='', encoding='utf8') as f:
                w = csv.writer(f, lineterminator='\n')
                w.writerow(COLUMNS)
                for r in rows[n:n + ROWS_PER_FILE]:
                    w.writerow([r.get(c, '') if c in ('input', 'source_id', 'context', 'split', 'domain')
                                else (dumps(r[c]) if r.get(c) not in (None, '', [], {}) else '') for c in COLUMNS])

    def stats(self, train, ev):
        def count(rows):
            c = {'rows': len(rows), 'goal_types': collections.Counter(), 'roles': collections.Counter(), 'refs': collections.Counter(),
                 'rows_with': collections.Counter(), 'ref_distance': collections.Counter()}
            for r in rows:
                for t in r.get('goal_types') or []: c['goal_types'][t] += 1
                for x in r.get('roles') or []: c['roles'][x['role']] += 1
                for x in r.get('refs') or []:
                    c['refs'][x.get('refers', '?')] += 1
                    if x.get('distance'): c['ref_distance'][x['distance']] += 1
                for k in ('goal_types', 'roles', 'refs'):
                    if r.get(k): c['rows_with'][k] += 1
            return {k: (dict(v.most_common()) if isinstance(v, collections.Counter) else v) for k, v in c.items()}
        return {'source': self.source, 'train': count(train), 'eval': count(ev), 'left_out': dict(self.counts)}
