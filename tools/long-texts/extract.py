"""Reads the downloaded data files of the long-texts sources (data only, never their code) and writes paragraph-sized
candidates and whole documents:
  python3 -I tools/long-texts/extract.py
-> imported/_work/long-texts/<source>.jsonl, one line per candidate:
   {source, kind, group, text, words, title, url, doc, para}
   group: the unit that is kept whole on one side of the split (a dialogue tree, a meeting, an article, a book, an image);
   doc/para: set on the paragraphs of a document candidate (doc id, paragraph number from 1, in the order of the text).
No language model. Paragraph candidates have 40-400 words; a document candidate is a run of paragraphs of 1,000-3,000
words (a prefix of the text when it is longer), its paragraphs each of at least 3 words.
"""
import gzip, html, json, os, re, sys, unicodedata, zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
DL = os.path.join(ROOT, 'imported', '_downloads')
OUT = os.path.join(ROOT, 'imported', '_work', 'long-texts')
os.makedirs(OUT, exist_ok=True)
WORD = re.compile(r"[^\W_]+(?:['’][^\W_]+)*")


def nwords(text):
    return len(WORD.findall(text))


def clean(text):
    text = unicodedata.normalize('NFC', text).replace(' ', ' ').replace('​', '')
    return re.sub(r'\s+', ' ', text).strip()


def para_ok(text, lo=40, hi=400, end=True):
    n = nwords(text)
    if n < lo or n > hi: return False
    if re.search(r'https?://|www\.|@\w+\.\w|```|\{\{|\}\}|<[a-z/][^>]*>|\|\s*\||\t', text): return False   # links, code, markup, tables
    if re.search(r'[Ѐ-ӿ֐-ۿऀ-෿฀-๿぀-ヿ㐀-鿿가-힯]', text): return False
    if sum(c.isdigit() for c in text) > 0.15 * len(text): return False
    if re.search(r'[=^<>{}\\]|\(\(|\)\)| [*/+] ', text): return False                                  # formulas, code
    if end and not re.search(r'[.!?]["”’)]?$', text): return False                                                     # a broken-off end
    return True


def writer(source):
    f = open(os.path.join(OUT, source + '.jsonl'), 'w', encoding='utf8')
    counts = {'paragraphs': 0, 'documents': 0, 'document_paragraphs': 0}

    def put(kind, group, text, title='', url='', doc=None, para=None):
        f.write(json.dumps({'source': source, 'kind': kind, 'group': group, 'text': text, 'words': nwords(text), 'title': title, 'url': url,
                            'doc': doc, 'para': para}, ensure_ascii=False) + '\n')
        if doc is None: counts['paragraphs'] += 1
        else: counts['document_paragraphs'] += 1

    def put_doc(kind, group, doc, paragraphs, title='', url=''):
        """paragraphs: list of texts in order; takes a prefix of at most 3,000 words; keeps the doc if >= 1,000 words."""
        out, total = [], 0
        for p in paragraphs:
            n = nwords(p)
            if n < 3: continue
            if total + n > 3000: break
            out.append(p); total += n
        if total < 1000 or len(out) < 5: return False
        for i, p in enumerate(out, 1): put(kind, group, p, title, url, doc, i)
        counts['documents'] += 1
        return True
    return f, put, put_doc, counts


# ---- OpenAssistant oasst2: the prompter's messages (first messages and follow-ups), English, reviewed, not flagged (PII, spam, ...)
def oasst2():
    f, put, _, counts = writer('oasst2')
    path = os.path.join(DL, 'oasst2', '2023-11-05_oasst2_ready.messages.jsonl.gz')
    for line in gzip.open(path, 'rt', encoding='utf8'):
        m = json.loads(line)
        if m['role'] != 'prompter' or m['lang'] != 'en' or m.get('deleted') or m.get('synthetic'): continue
        if not m.get('review_result'): continue
        labels = m.get('labels') or {}
        if any((labels.get(k) or {}).get('value', 0) > 0 for k in ('pii', 'spam', 'not_appropriate', 'hate_speech', 'sexual_content', 'lang_mismatch')): continue
        if (labels.get('toxicity') or {}).get('value', 0) > 0.4: continue
        raw = m['text']
        if '\n\n' in raw.strip() and re.search(r'^\s*([-*•]|\d+[.)])\s', raw, re.M): continue                  # lists
        if re.search(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|\+?\d[\d ()-]{8,}\d', raw): continue           # an e-mail address or a phone number
        text = clean(raw)
        if para_ok(text, end=False): put('request' if m.get('parent_id') is None else 'request-followup', m['message_tree_id'], text,
                                         url='https://huggingface.co/datasets/OpenAssistant/oasst2')
    f.close(); return counts


# ---- databricks-dolly-15k: contexts (mostly Wikipedia paragraphs), long instructions, human-written responses
def dolly():
    f, put, _, counts = writer('dolly-15k')
    for k, line in enumerate(open(os.path.join(DL, 'dolly-15k', 'databricks-dolly-15k.jsonl'), encoding='utf8')):
        r = json.loads(line)
        group = f'dolly-{k}'
        for field, kind in (('instruction', 'request'), ('context', 'encyclopedic'), ('response', 'answer')):
            raw = r.get(field) or ''
            if '\n' in raw.strip() and re.search(r'^\s*([-*•]|\d+[.)])\s', raw, re.M): continue
            text = clean(raw)
            if para_ok(text): put(kind if field != 'response' else 'answer-' + r['category'], group, text,
                                  url='https://huggingface.co/datasets/databricks/databricks-dolly-15k')
    f.close(); return counts


# ---- AMI Meeting Corpus: abstractive summaries (meeting notes) and speaker turns (transcripts)
def ami():
    f, put, put_doc, counts = writer('ami')
    z = zipfile.ZipFile(os.path.join(DL, 'ami', 'ami_public_manual_1.6.2.zip'))
    names = z.namelist()
    url = 'https://groups.inf.ed.ac.uk/ami/corpus/'
    for name in sorted(n for n in names if n.startswith('abstractive/') and n.endswith('.xml')):
        meeting = name.split('/')[1].split('.')[0]
        s = z.read(name).decode('latin1')
        for section in ('abstract', 'actions', 'decisions', 'problems'):
            for block in re.findall(rf'<{section}\b[^>]*>(.*?)</{section}>', s, re.S):
                sents = [clean(html.unescape(x)) for x in re.findall(r'<sentence\b[^>]*>(.*?)</sentence>', block, re.S)]
                sents = [x if re.search(r'[.!?]$', x) else x + '.' for x in sents if x]
                text = ' '.join(sents)
                if para_ok(text): put('meeting-' + section, meeting, text, f'AMI {meeting} summary ({section})', url)
    # transcripts: words per speaker, segments ordered by time, consecutive segments of one speaker merged into a turn
    words_by_file = {}
    for name in names:
        if name.startswith('words/') and name.endswith('.xml'):
            s = z.read(name).decode('latin1')
            toks = []
            for m in re.finditer(r'<(w|disfmarker|vocalsound|gap)\b([^>]*?)(?:/>|>(.*?)</\1>)', s, re.S):
                tag, attrs, body = m.group(1), m.group(2), m.group(3)
                wid = re.search(r'nite:id="([^"]+)"', attrs).group(1)
                if tag == 'w': toks.append((wid, html.unescape(body or ''), 'punc="true"' in attrs, 'trunc="true"' in attrs))
                else: toks.append((wid, None, False, False))
            words_by_file[name.split('/')[1]] = (toks, {t[0]: i for i, t in enumerate(toks)})
    meetings = {}
    for name in names:
        if not (name.startswith('segments/') and name.endswith('.xml')): continue
        meeting, speaker = name.split('/')[1].split('.')[:2]
        s = z.read(name).decode('latin1')
        for seg in re.finditer(r'<segment\b([^>]*)>(.*?)</segment>', s, re.S):
            start = float(re.search(r'transcriber_start="([^"]+)"', seg.group(1)).group(1))
            for href in re.findall(r'href="([^"#]+)#id\(([^)]+)\)(?:\.\.id\(([^)]+)\))?"', seg.group(2)):
                file, a, b = href
                if file not in words_by_file: continue
                toks, index = words_by_file[file]
                i, j = index.get(a), index.get(b or a)
                if i is None or j is None: continue
                meetings.setdefault(meeting, []).append((start, speaker, toks[i:j + 1]))

    def render(toks):
        out, bad = '', False
        for _, w, punc, trunc in toks:
            if w is None: continue
            if trunc: continue                       # a word broken off in speech is left out (cleaned transcript)
            if punc or not out: out += w
            else: out += ' ' + w
        out = re.sub(r'\s+([,.?!])', r'\1', out).strip()
        return out[:1].upper() + out[1:], bad
    for meeting, segs in sorted(meetings.items()):
        segs.sort(key=lambda x: x[0])
        turns = []
        for start, speaker, toks in segs:
            if turns and turns[-1][0] == speaker: turns[-1][1].extend(toks)
            else: turns.append([speaker, list(toks)])
        rendered = []
        for speaker, toks in turns:
            text, bad = render(toks)
            text = clean(text)
            rendered.append((speaker, text, bad))
            if not bad and para_ok(text, 40, 300): put('meeting-turn', meeting, text, f'AMI {meeting} transcript', url)
        # a document: a window of the meeting's turns (each turn one paragraph), from a scenario meeting's start
        if meeting.startswith(('ES', 'IS', 'TS')) and meeting.endswith('a') and not any(b for _, _, b in rendered[:150]):
            paras = [t for _, t, _ in rendered if nwords(t) >= 3]
            put_doc('meeting-transcript', meeting, f'ami-{meeting}', paras, f'AMI {meeting} transcript, opening', url)
    f.close(); return counts


# ---- DOCCI: detailed descriptions of photographs (scene descriptions)
def docci():
    f, put, _, counts = writer('docci')
    for line in open(os.path.join(DL, 'docci', 'docci_descriptions.jsonlines'), encoding='utf8'):
        r = json.loads(line)
        text = clean(r['description'])
        if para_ok(text): put('scene-description', r['example_id'], text, url='https://google.github.io/docci')
    f.close(); return counts


# ---- Wikimedia wikis (plain-text extracts fetched by fetch-wiki.py; Wikipedia dump text fetched by fetch-hf-rows.py)
SKIP_SECTIONS = re.compile(r'^(references?|see also|external links?|notes?|sources?|further reading|related (news|articles)|bibliography|gallery|'
                           r'footnotes|citations|works cited|other websites|links|ingredients|equipment|nutrition|filmography|discography|'
                           r'awards|track listing|related pages|other websites|works|publications|results|statistics|career statistics|honours|honors|external sources)$', re.I)


def wiki(source, kind):
    f, put, put_doc, counts = writer(source)
    paths = [os.path.join(DL, source, name) for name in ('articles.jsonl', 'hf-articles.jsonl')]
    seen_titles = set()
    for line in (line for path in paths if os.path.exists(path) for line in open(path, encoding='utf8')):
        a = json.loads(line)
        if a['title'] in seen_titles: continue
        seen_titles.add(a['title'])
        title, url = a['title'], a['url']
        section, body = '', []
        for raw in a['text'].split('\n'):
            h = re.match(r'^(=+)\s*(.*?)\s*\1$', raw.strip())
            if h: section = h.group(2); continue
            if 'config' in a and raw.strip() and nwords(raw) <= 6 and not re.search(r'[.!?:]["”’)]?$', raw.strip()):
                section = raw.strip(); continue                                                              # a heading of the dump text
            if SKIP_SECTIONS.match(section.strip()): continue
            text = clean(raw)
            if not text: continue
            if source == 'wikinews' and re.match(r'^(\w+day, )?\w+ \d{1,2}, \d{4}$', text): continue        # the dateline
            body.append((section, text))
        if source == 'wikibooks':
            # a recipe's procedure: its steps, in order, joined into one paragraph (each step is a sentence of the text)
            steps = [t for s, t in body if re.match(r'^(procedure|method|directions|preparation|instructions|steps)\b', s, re.I)]
            if steps and all(re.search(r'[.!?]$', t) for t in steps):
                joined = ' '.join(steps)
                if para_ok(joined): put('procedure', title, joined, title, url)
            for s, t in body:
                if not re.match(r'^(procedure|method|directions|preparation|instructions|steps)\b', s, re.I) and para_ok(t): put('description', title, t, title, url)
            continue
        for s, t in body:
            if para_ok(t): put(kind, title, t, title, url)
        put_doc(kind, title, f'{source}-{a["pageid"]}', [t for s, t in body if re.search(r'[.!?:]["”’)]?$', t)], title, url)
    f.close(); return counts


# ---- Project Gutenberg (public domain in the USA): stories and instructions, files from the pglaf.org mirror
def gutenberg():
    f, put, put_doc, counts = writer('gutenberg')
    folder = os.path.join(DL, 'gutenberg')
    books = json.load(open(os.path.join(folder, 'books.json'), encoding='utf8'))   # {id: {title, author, year, kind}}
    for bid, meta in books.items():
        path = os.path.join(folder, f'pg{bid}.txt')
        if not os.path.exists(path): continue
        s = open(path, encoding='utf8', errors='replace').read().replace('\r\n', '\n')
        m = re.search(r'\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n', s)
        if m: s = s[m.end():]
        m = re.search(r'\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG', s)
        if m: s = s[:m.start()]
        url = f'https://www.gutenberg.org/ebooks/{bid}'
        chapters, current = [], []
        for block in re.split(r'\n\s*\n', s):
            raw = block.strip()
            if not raw: continue
            one = clean(raw)
            if re.match(r'^(chapter|book|part|section|lesson)\b[\s\w.:,\'-]{0,80}$', one, re.I) or re.match(r'^[IVXLC]+\.?(\s.{0,60})?$', one):
                if current: chapters.append(current)
                current = []; continue
            if re.search(r'\[(illustration|footnote|sidenote)', one, re.I): continue
            if raw.isupper(): continue
            if re.search(r'^\s{4,}', block, re.M) and nwords(one) < 60: continue                                 # verse, tables, indented lists
            text = re.sub(r'_([^_]+)_', r'\1', one).replace('--', '—')
            current.append(text)
        if current: chapters.append(current)
        for c, paras in enumerate(chapters, 1):
            for p in paras:
                if para_ok(p): put(meta['kind'], f'gutenberg-{bid}-ch{c}', p, meta['title'], url)        # a chapter is the unit kept on one side
            put_doc(meta['kind'], f'gutenberg-{bid}-ch{c}', f'gutenberg-{bid}-ch{c}', paras, f'{meta["title"]}, chapter {c}', url)
    f.close(); return counts


if __name__ == '__main__':
    only = set(sys.argv[1:])
    jobs = {'oasst2': oasst2, 'dolly-15k': dolly, 'ami': ami, 'docci': docci, 'gutenberg': gutenberg,
            'simple-wikipedia': lambda: wiki('simple-wikipedia', 'encyclopedic'), 'wikipedia': lambda: wiki('wikipedia', 'encyclopedic'),
            'wikinews': lambda: wiki('wikinews', 'news-report'), 'wikibooks': lambda: wiki('wikibooks', 'how-to')}
    for name, job in jobs.items():
        if only and name not in only: continue
        print(name, job(), flush=True)
