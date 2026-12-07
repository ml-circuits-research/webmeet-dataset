"""Build a local exact and punctuation-insensitive exclusion index from the two checkouts."""
import csv
import gzip
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from collections import Counter
from functools import lru_cache
from pathlib import Path

dataset = Path(__file__).resolve().parents[2]
repo = dataset.parent / 'soplang-nlu'
work = repo / '.local-data/official/real-import'
run = repo / 'eval-results/2026-12-04-official-2'
csv.field_size_limit(sys.maxsize)


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


@lru_cache(maxsize=100000)
def norm(text):
    return ' '.join(re.findall(r'[^\W_]+', unicodedata.normalize('NFKC', text).casefold()))


def fields(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in {'text', 'original', 'prompt', 'message', 'utterance', 'question'} and isinstance(v, str):
                yield v
            elif isinstance(v, (dict, list)):
                yield from fields(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from fields(v)


def records(path):
    ext = path.name.removesuffix('.gz').split('.')[-1]
    opener = gzip.open if path.suffix == '.gz' else open
    with opener(path, 'rt', newline='') as f:
        if ext == 'csv':
            for row in csv.DictReader(f):
                yield from fields(row)
        elif ext == 'jsonl':
            for line in f:
                if line.strip():
                    yield from fields(json.loads(line))
        elif ext == 'json':
            yield from fields(json.load(f))


def inventory():
    work.mkdir(exist_ok=True, parents=True)
    totals = {}
    def save(group, files, other=()):
        exact, normalized = set(), set()
        counts = Counter()
        def put(t):
            counts['rows'] += 1
            exact.add(digest(t))
            normalized.add(digest(norm(t)))
        for path in files:
            counts['files'] += 1
            try:
                for t in records(path):
                    put(t)
            except json.JSONDecodeError:
                # Some historic model responses use a .json name for fenced or incomplete output.
                opener = gzip.open if path.suffix == '.gz' else open
                with opener(path, 'rt') as f:
                    raw = f.read()
                for m in re.finditer(r'"(?:text|original|prompt|message|utterance|question)"\s*:\s*("(?:[^"\\]|\\.)*")', raw):
                    put(json.loads(m[1]))
                counts['nonstandard_json_files'] += 1
        for name, texts in other:
            counts['files'] += 1
            for t in texts:
                put(t)
        for k, values in [('exact', exact), ('normalized', normalized)]:
            (work / (group+'-'+k+'.txt')).write_text(''.join(h+'\n' for h in sorted(values)))
        totals[group] = dict(counts, distinctExact=len(exact), distinctNormalized=len(normalized))
        print(group, totals[group], flush=True)
    save('corpus', (p for folder in ['syntax/train','legacy'] for p in (dataset/folder).rglob('*.csv')))
    brain = repo / '.local-data/brainvss/e1/v10/train.texts.json'
    rvss = repo / '.local-data/rvss/at-d20'
    save('models', (rvss/k/'distill.jsonl.gz' for k in 'abcp'), [(brain, json.loads(brain.read_text()))])
    tracked = subprocess.check_output(['git','-C',repo,'ls-tree','-r','--name-only','c5e2171','eval-results'],text=True).splitlines()
    archived = [repo/p for p in tracked if re.search(r'\.(csv|jsonl?)(\.gz)?$', p)]
    current = [run/'concat/texts.json',run/'long/documents.json']
    save('evaluation', [*sorted((dataset/'syntax/eval/nlu').rglob('*.csv')), *archived, *current])
    (work/'inventory.json').write_text(json.dumps(totals,indent=2)+'\n')


if __name__ == '__main__':
    inventory()
