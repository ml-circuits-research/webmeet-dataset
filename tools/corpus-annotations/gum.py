# GUM (Georgetown University Multilayer corpus) coreference -> corpus-annotations/{train,eval}/gum/.
# Data files only (imported/_downloads/gum/data/, extracted from the repository tarball; no script of the repository
# is run): coref/gum/tsv/*.tsv (WebAnno TSV 3.2: mentions with entity type and information status, coreference and
# bridging relations), dep/*.conllu (the sentence text with its original spacing: `# text =`), xml/*.xml (partition,
# genre). Only the genres of corpus-annotations/mappings/gum.json genres_included (licence check: see ATTRIBUTION.md).
#   python3 -I tools/corpus-annotations/gum.py
import sys, os, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Builder, context_of, dumps, mapping, DOWNLOADS
from coref_refs import refs_of_document

SRC = os.path.join(DOWNLOADS, 'gum', 'data')
MP = mapping('gum')
MP['reference_words'], MP['skip_words'], MP['pronoun_words'] = set(MP['reference_words']), set(MP['skip_words']), set(MP['pronoun_words'])
IDENT = set(MP['identity_links'])
item = re.compile(r'^(.*?)\[(\d+)\]$')


def read_conllu(path):
    """[(text, [token forms])] per sentence."""
    out, text, toks = [], None, []
    for line in open(path, encoding='utf8'):
        line = line.rstrip('\n')
        if line.startswith('# text = '): text = line[9:]
        elif line.startswith('#'): continue
        elif not line.strip():
            if text is not None: out.append((text, toks))
            text, toks = None, []
        else:
            c = line.split('\t')
            if '-' in c[0] or '.' in c[0]: continue
            toks.append(c[1])
    if text is not None: out.append((text, toks))
    return out


def read_tsv(path):
    """sentences: [[(addr, form, cols)]]"""
    sents, cur = [], None
    for line in open(path, encoding='utf8'):
        line = line.rstrip('\n')
        if line.startswith('#Text='):
            cur = []; sents.append(cur); continue
        if not line or line.startswith('#'): continue
        c = line.split('\t')
        cur.append((c[0], c[2], c))
    return sents


def align(text, forms):
    """Character offsets of the tokens in the original sentence text, or None."""
    pos, out = 0, []
    for f in forms:
        i = text.find(f, pos)
        if i < 0 or text[pos:i].strip(): return None
        out.append((i, i + len(f))); pos = i + len(f)
    return out


def parts(v):
    return [] if v in ('_', '') else v.split('|')


def convert(doc, b, counts):
    meta = open(os.path.join(SRC, 'xml', doc + '.xml'), encoding='utf8').readline()
    part = re.search(r' partition="([^"]*)"', meta).group(1)
    genre = re.search(r' type="([^"]*)"', meta).group(1)
    conl = read_conllu(os.path.join(SRC, 'dep', doc + '.conllu'))
    tsv = read_tsv(os.path.join(SRC, 'coref', 'gum', 'tsv', doc + '.tsv'))
    if len(conl) != len(tsv): counts['documents: sentence count differs (left out)'] += 1; return
    texts, offs, where = [], [], {}
    for si, (sent, (text, forms)) in enumerate(zip(tsv, conl)):
        o = align(text, [t[1] for t in sent])
        if o is None:  # fall back to the tokenized text of the TSV
            text = ' '.join(t[1] for t in sent); o = align(text, [t[1] for t in sent]); counts['sentences: tokenized text kept'] += 1
        texts.append(text); offs.append(o)
        for ti, t in enumerate(sent): where[t[0]] = (si, ti)
    spans, rels = {}, []
    for si, sent in enumerate(tsv):
        for ti, (addr, form, c) in enumerate(sent):
            ents, infs, ids = parts(c[3]), parts(c[4]), parts(c[6])
            for k, e in enumerate(ents):
                m = item.match(e)
                if not m: counts['span without id (left out)'] += 1; continue
                sid = int(m.group(2))
                sp = spans.setdefault(sid, {'id': sid, 'entity': m.group(1), 'toks': []})
                sp['toks'].append((si, ti))
                if k < len(infs):
                    mi = item.match(infs[k]); sp['infstat'] = mi.group(1) if mi else infs[k]
                if k < len(ids):
                    mi = item.match(ids[k]); v = mi.group(1) if mi else ids[k]
                    if v != '_': sp['identity'] = v
            for typ, tgt in zip(parts(c[8]), parts(c[9])):
                m = re.match(r'^([\d-]+)\[(\d+)_(\d+)\]$', tgt)
                if not m: counts['relation without ids (left out)'] += 1; continue
                rels.append((typ, int(m.group(2)), int(m.group(3))))
    parent = {}
    def find(x):
        while parent.get(x, x) != x: x = parent[x]
        return x
    for typ, a, d in rels:
        if typ in IDENT and a in spans and d in spans: parent[find(a)] = find(d)
    mentions, by_id = [], {}
    for sid, sp in spans.items():
        si = sp['toks'][0][0]
        toks = sorted(t for s, t in sp['toks'] if s == si)
        if len(set(s for s, t in sp['toks'])) > 1: counts['mentions across sentences (cut at the first sentence)'] += 1
        st, en = offs[si][toks[0]][0], offs[si][toks[-1]][1]
        m = {'s': si, 'start': st, 'end': en, 'text': texts[si][st:en], 'id': sid, 'entity': sp['entity'],
             'infstat': sp.get('infstat'), 'identity': sp.get('identity'), 'root': find(sid)}
        mentions.append(m); by_id[sid] = m
    groups = {}
    for m in mentions: groups.setdefault(m['root'], []).append(m)
    for ms in groups.values():
        ms.sort(key=lambda m: (m['s'], m['start'], -m['end']))
        for m in ms: m['chain'] = ms[0]['id'] if len(ms) > 1 else None
    links = {}
    for typ, a, d in rels:
        if a in by_id and d in by_id: links.setdefault(a, []).append((typ, d)); links.setdefault(d, []).append((typ, a))
    def before(o, m): return (o['s'], o['start']) < (m['s'], m['start'])
    for m in mentions:
        ts = sorted(set(t for t, o in links.get(m['id'], []) if t in IDENT and before(by_id[o], m)))
        if ts: m['link'] = '|'.join(ts)
    refs = refs_of_document(texts, mentions, MP)
    for si, text in enumerate(texts):
        ms = sorted((m for m in mentions if m['s'] == si), key=lambda m: (m['start'], -m['end']))
        om = []
        for m in ms:
            d = {'id': m['id'], 'text': m['text'], 'start': m['start'], 'end': m['end'], 'entity': m['entity']}
            if m.get('infstat'): d['infstat'] = m['infstat']
            if m.get('chain') is not None: d['chain'] = m['chain']
            if m.get('identity'): d['identity'] = m['identity']
            ls = [{'type': t, 'with': o, 'with_text': by_id[o]['text'], 'with_s': by_id[o]['s'] + 1}
                  for t, o in links.get(m['id'], []) if t in IDENT or not t.startswith(MP['bridging_prefix'])]
            if ls: d['links'] = ls
            br = [{'type': t[len(MP['bridging_prefix']):], 'anchor': o, 'anchor_text': by_id[o]['text'], 'anchor_s': by_id[o]['s'] + 1}
                  for t, o in links.get(m['id'], []) if t.startswith(MP['bridging_prefix']) and before(by_id[o], m)]
            if br: d['bridging'] = br
            om.append(d)
        row = {'input': text, 'source_id': f'{doc}#s{si + 1}', 'context': context_of([('user', t) for t in texts[:si]]),
               'split': part, 'domain': genre, 'goal_types': [], 'roles': [], 'refs': refs[si],
               'original': {'doc': doc, 'sentence': si + 1, 'mentions': om}}
        b.add(row, group=doc, heldout_split=(part == MP['eval_split']))


def main():
    b = Builder('gum')
    docs = sorted(os.path.basename(p)[:-4] for g in MP['genres_included'] for p in glob.glob(os.path.join(SRC, 'coref', 'gum', 'tsv', f'GUM_{g}_*.tsv')))
    for doc in docs: convert(doc, b, b.counts)
    b.counts['documents'] = len(docs)
    b.finish()


if __name__ == '__main__':
    main()
