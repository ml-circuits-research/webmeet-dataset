# WinoGrande 1.1 (AllenAI) -> corpus-annotations/train/winogrande/. Data files only: the jsonl files of
# winogrande_1.1.zip (imported/_downloads/winogrande/data/winogrande_1.1/). A Winograd-style sentence with a blank '_'
# and two candidate names; refs = one 'blank' entry whose antecedent is the correct option.
#   python3 -I tools/corpus-annotations/winogrande.py
import sys, os, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Builder, mapping, DOWNLOADS

SRC = os.path.join(DOWNLOADS, 'winogrande', 'data', 'winogrande_1.1')
MP = mapping('winogrande')


def place(text, value, blank):
    """The occurrence of value (whole words, case-insensitive) nearest before the blank, else the first after it."""
    spans = [(m.start(), m.end()) for m in re.finditer(r'(?<![\w])' + re.escape(value.lower()) + r'(?![\w])', text.lower())]
    before = [s for s in spans if s[1] <= blank]
    return before[-1] if before else (spans[0] if spans else None)


def main():
    b = Builder('winogrande')
    for name, spec in MP['files'].items():
        for line in open(os.path.join(SRC, name), encoding='utf8'):
            r = json.loads(line)
            text = r['sentence']
            if text.count(MP['blank']) != 1: b.counts['not exactly one blank (left out)'] += 1; continue
            k = text.index(MP['blank'])
            if r.get('answer') not in ('1', '2'): b.counts['no answer (left out)'] += 1; continue
            ans = r['option' + r['answer']]
            e = {'kind': MP['kind'], 'piece': text, 'word': MP['blank'], 'n': 1, 'start': k, 'end': k + 1, 'refers': 'same', 'antecedent': ans}
            sp = place(text, ans, k)
            if sp:
                e['antecedent_start'], e['antecedent_end'] = sp
                if sp[0] > k: e['cataphora'] = True
            else: b.counts['answer not found in the sentence (offsets missing)'] += 1
            e.update(where='piece', sentences_back=0, distance='in-piece', candidates=[r['option1'], r['option2']])
            row = {'input': text, 'source_id': r['qID'], 'context': '', 'split': spec['split'], 'domain': MP['domain'],
                   'goal_types': [], 'roles': [], 'refs': [e], 'original': r}
            b.add(row, group=r['qID'].rsplit('-', 1)[0], heldout_split=False)
    b.finish()


if __name__ == '__main__':
    main()
