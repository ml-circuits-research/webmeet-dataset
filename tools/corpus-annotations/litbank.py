# LitBank coreference -> corpus-annotations/train/litbank/ (LitBank has no official test split).
# Data files only (imported/_downloads/litbank/data/, extracted from the repository tarball; the tagger code of the
# repository is not used): coref/tsv/<doc>.txt (one tokenized sentence per line) and coref/tsv/<doc>.ann (MENTION,
# COREF, COP, APPOS records). The sentence text is detokenized here (spaces removed before punctuation and clitics,
# after opening brackets and quotes) so the input reads as normal text; the mention offsets follow.
#   python3 -I tools/corpus-annotations/litbank.py
import sys, os, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Builder, context_of, mapping, DOWNLOADS
from coref_refs import refs_of_document

SRC = os.path.join(DOWNLOADS, 'litbank', 'data', 'coref', 'tsv')
MP = mapping('litbank')
for k in ('reference_words', 'skip_words', 'pronoun_words'): MP[k] = set(MP[k])

NO_SPACE_BEFORE = {',', '.', ';', ':', '!', '?', ')', ']', '}', '”', '’', '...', '....', "n't", "N'T"}
NO_SPACE_AFTER = {'(', '[', '{', '“', '‘', '$'}
CLITICS = {"'s", "'S", "'ll", "'ve", "'m", "'d", "'re", "'LL", "'VE", "'M", "'D", "'RE"}


def detok(tokens):
    """(text, [(start, end)] per token)."""
    text, offs, quote_open, glue = '', [], {'"': False, "'": False}, True
    for i, t in enumerate(tokens):
        attach = glue or not text
        if t in NO_SPACE_BEFORE or t in CLITICS or t.lower() == "n't": attach = True
        nxt_glue = t in NO_SPACE_AFTER
        if t == "'" and not quote_open[t] and i > 0 and tokens[i - 1][-1:] in ('s', 'S') and i < len(tokens) - 1 and tokens[i + 1][:1].isalnum():
            attach = True; nxt_glue = False  # plural possessive: "the colliers' wives"
        elif t in quote_open:  # a straight quote: closing at the end of the sentence, opening at its start, else alternate
            closing = i == len(tokens) - 1 or (i > 0 and quote_open[t])
            if closing: attach = True; quote_open[t] = False
            else: quote_open[t] = True; nxt_glue = True
        if not attach: text += ' '
        offs.append((len(text), len(text) + len(t))); text += t
        glue = nxt_glue
    return text, offs


def convert(doc, b, counts):
    lines = [l.rstrip('\n') for l in open(os.path.join(SRC, doc + '.txt'), encoding='utf8')]
    sents = [l.split(' ') if l.strip() else [] for l in lines]
    texts, offs = [], []
    for toks in sents:
        t, o = detok(toks); texts.append(t); offs.append(o)
    mentions, chain_of, rels = {}, {}, []
    for line in open(os.path.join(SRC, doc + '.ann'), encoding='utf8'):
        c = line.rstrip('\n').split('\t')
        if c[0] == 'MENTION':
            mid, s, ts, es, te = c[1], int(c[2]), int(c[3]), int(c[4]), int(c[5])
            if es != s: counts['mentions across sentences (cut at the first sentence)'] += 1; te = len(sents[s]) - 1
            st, en = offs[s][ts][0], offs[s][te][1]
            mentions[mid] = {'id': mid, 's': s, 'start': st, 'end': en, 'text': texts[s][st:en], 'entity': c[7] or None,
                             'mention_type': c[8] if len(c) > 8 else None, 'source_text': c[6]}
        elif c[0] == 'COREF': chain_of[c[1]] = c[2]
        elif c[0] in MP['relation_records']: rels.append((c[0], c[1], c[2]))
    for mid, ch in chain_of.items():
        if mid in mentions: mentions[mid]['chain'] = ch
    sizes = {}
    for m in mentions.values():
        if m.get('chain'): sizes[m['chain']] = sizes.get(m['chain'], 0) + 1
    for m in mentions.values():
        if m.get('chain') and sizes[m['chain']] < 2: m['singleton'] = True
    ms = sorted(mentions.values(), key=lambda m: (m['s'], m['start'], -m['end']))
    for m in ms:
        if m['text'].replace(' ', '') != m['source_text'].replace(' ', ''): counts['mention text differs from the source text'] += 1
    refs = refs_of_document(texts, [dict(m, chain=None if m.get('singleton') else m.get('chain')) for m in ms], MP)
    links = {}
    for typ, a, d in rels:
        if a in mentions and d in mentions:
            links.setdefault(a, []).append((typ, d)); links.setdefault(d, []).append((typ, a))
    for si, text in enumerate(texts):
        if not text.strip(): continue
        om = []
        for m in (x for x in ms if x['s'] == si):
            d = {'id': m['id'], 'text': m['text'], 'start': m['start'], 'end': m['end'], 'mention_type': m['mention_type']}
            if m['entity']: d['entity'] = m['entity']
            if m.get('chain'): d['chain'] = m['chain']
            ls = [{'type': t, 'with': o, 'with_text': mentions[o]['text'], 'with_s': mentions[o]['s']} for t, o in links.get(m['id'], [])]
            if ls: d['links'] = ls
            om.append(d)
        prev = [t for t in texts[:si] if t.strip()]
        row = {'input': text, 'source_id': f'{doc}#s{si}', 'context': context_of([('user', t) for t in prev]),
               'split': 'all', 'domain': 'literature', 'goal_types': [], 'roles': [], 'refs': refs[si],
               'original': {'doc': doc, 'sentence': si, 'mentions': om}}
        b.add(row, group=doc, heldout_split=False)


def main():
    b = Builder('litbank')
    docs = sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(SRC, '*.ann')))
    for doc in docs: convert(doc, b, b.counts)
    b.counts['documents'] = len(docs)
    b.finish()


if __name__ == '__main__':
    main()
