# GAP (Gendered Ambiguous Pronouns, Google) -> corpus-annotations/train/gap/ (development, validation) and
# corpus-annotations/eval/gap/ (the official test split). Data files only: imported/_downloads/gap/gap-*.tsv.
# One row per example: the whole snippet is the input (context empty); refs = the pronoun at its offset.
#   python3 -I tools/corpus-annotations/gap.py
import sys, os, csv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Builder, mapping, DOWNLOADS
from coref_refs import occurrence

SRC = os.path.join(DOWNLOADS, 'gap')
MP = mapping('gap')


def main():
    b = Builder('gap')
    refw = set(MP['reference_words'])
    for name, spec in MP['files'].items():
        for r in csv.DictReader(open(os.path.join(SRC, name), encoding='utf8', newline=''), delimiter='\t', quoting=csv.QUOTE_NONE):
            text, p, po = r['Text'], r['Pronoun'], int(r['Pronoun-offset'])
            a, ao, b_, bo = r['A'], int(r['A-offset']), r['B'], int(r['B-offset'])
            ok = text[po:po + len(p)] == p and text[ao:ao + len(a)] == a and text[bo:bo + len(b_)] == b_
            if not ok: b.counts['offsets do not match the text (left out)'] += 1; continue
            if p.lower() not in refw: b.counts['pronoun not in the mapping list (left out)'] += 1; continue
            at, bt = r['A-coref'].upper() == 'TRUE', r['B-coref'].upper() == 'TRUE'
            e = {'kind': 'reference', 'piece': text, 'word': p, 'n': occurrence(text, p, po), 'start': po, 'end': po + len(p)}
            if at and bt: b.counts['both A and B true (left out)'] += 1; continue
            if at or bt:
                name_, off = (a, ao) if at else (b_, bo)
                if off > po:  # GAP marks one occurrence of the name; the same name said before the pronoun is its antecedent
                    prior = text.rfind(name_, 0, po)
                    if prior >= 0: off = prior; e['name_occurrence_moved'] = True; b.counts['antecedent moved to an earlier occurrence of the name'] += 1
                e.update(refers='same', antecedent=name_, antecedent_start=off, antecedent_end=off + len(name_))
                if off > po: e['cataphora'] = True
                e['gap_label'] = 'A' if at else 'B'
                e.update(where='piece', sentences_back=0, distance='in-piece')
            else:
                e.update(refers='unknown', gap_label='neither')
            e['candidates'] = [a, b_]
            row = {'input': text, 'source_id': r['ID'], 'context': '', 'split': spec['split'], 'domain': MP['domain'],
                   'goal_types': [], 'roles': [], 'refs': [e],
                   'original': {'id': r['ID'], 'pronoun': p, 'pronoun_offset': po, 'A': a, 'A_offset': ao, 'A_coref': at,
                                'B': b_, 'B_offset': bo, 'B_coref': bt, 'url': r['URL']}}
            b.add(row, group=r['ID'], heldout_split=spec['eval'])
    b.finish()


if __name__ == '__main__':
    main()
