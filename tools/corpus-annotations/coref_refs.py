# The `refs` entries of the coreference sources (gum, litbank): from the mentions and chains of one document to one
# list of reference entries per sentence, in the refs style of the semantic-goal rows (kind, piece, word, n, refers,
# antecedent, ...). The word lists come from the source's mapping file (corpus-annotations/mappings/<source>.json):
#   reference_words  third-person pronouns and pointing words said alone -> kind "reference"
#   skip_words       first/second person, relative and other pronouns: no refs entry (they stay in `original`)
#   definite_prefixes  a mention starting with one of them -> kind "definite"; any other mention -> kind "mention"
#   pronoun_words    every pronoun form: an antecedent that is one of them gets an extra "antecedent_named"
import re

CONTEXT_SENTENCES = 6


def occurrence(piece, word, start):
    """The occurrence number (from 1) of word (lower case, whole word) in piece for the occurrence at `start`."""
    pat = re.compile(r'(?<![\w])' + re.escape(word.lower()) + r'(?![\w])')
    n = 0
    for m in pat.finditer(piece.lower()):
        n += 1
        if m.start() >= start: return n
    return max(n, 1)


def kind_of(text, mp):
    low = re.sub(r'\s+', ' ', text.strip().lower())
    if low in mp['reference_words']: return 'reference'
    if low in mp['skip_words']: return None
    if any(low.startswith(p) for p in mp['definite_prefixes']): return 'definite'
    return 'mention'


def is_pronoun(text, mp):
    return re.sub(r'\s+', ' ', text.strip().lower()) in mp['pronoun_words']


def refs_of_document(sentences, mentions, mp):
    """sentences: list of sentence texts; mentions: dicts {s, start, end, text, chain, entity?, link?} with character
    offsets in sentences[s]. Returns one list of refs entries per sentence."""
    chains = {}
    for m in mentions:
        if m.get('chain') is None: continue
        chains.setdefault(m['chain'], []).append(m)
    for ms in chains.values(): ms.sort(key=lambda m: (m['s'], m['start'], -m['end']))
    out = [[] for _ in sentences]
    for m in mentions:
        ms = chains.get(m.get('chain')) if m.get('chain') is not None else None
        if not ms or len(ms) < 2: continue
        kind = kind_of(m['text'], mp)
        if kind is None: continue
        piece = sentences[m['s']]
        earlier = [o for o in ms if o is not m and (o['s'] < m['s'] or (o['s'] == m['s'] and o['end'] <= m['start']))]
        e = {'kind': kind, 'piece': piece, 'word': m['text'], 'n': occurrence(piece, m['text'], m['start']),
             'start': m['start'], 'end': m['end']}
        if earlier:
            a = earlier[-1]
            back = m['s'] - a['s']
            e['refers'] = 'same' if back == 0 else 'outside'
            e['antecedent'] = a['text']
            if is_pronoun(a['text'], mp):
                named = [o for o in earlier if not is_pronoun(o['text'], mp)]
                if named and named[-1]['text'] != a['text']: e['antecedent_named'] = named[-1]['text']
            if back == 0: e['antecedent_start'], e['antecedent_end'] = a['start'], a['end']
        else:
            if kind != 'reference': continue
            later = [o for o in ms if o is not m and o['s'] == m['s'] and o['start'] >= m['end']]
            if not later: continue
            a = later[0]; back = 0
            e.update(refers='same', antecedent=a['text'], antecedent_start=a['start'], antecedent_end=a['end'], cataphora=True)
        e['where'] = 'piece' if back == 0 else 'context' if back <= CONTEXT_SENTENCES else 'before-context'
        e['sentences_back'] = back
        e['distance'] = 'in-piece' if back == 0 else 'previous-sentence' if back == 1 else 'farther'
        if m.get('entity'): e['entity'] = m['entity']
        if m.get('link'): e['source_link'] = m['link']
        out[m['s']].append(e)
    for lst in out: lst.sort(key=lambda e: (e['start'], -e['end']))
    return out
