"""Fetches articles of a Wikimedia wiki through its public API (data only, plain-text extracts) for the long-texts import.
  python3 -I tools/long-texts/fetch-wiki.py <site> <out-dir> --count N [--min-bytes 6000] [--namespace 0] [--prefix Cookbook:]
site: simple.wikipedia.org, en.wikipedia.org, en.wikinews.org, en.wikibooks.org.
Writes <out-dir>/articles.jsonl: {title, pageid, revid, url, length, text} (text: the extract, sections as == headings ==),
and appends as it goes, so an interrupted run continues. Random articles of at least --min-bytes of wikitext. One request
every --pause seconds (default 2), a generic user agent, no personal details."""
import json, os, sys, time, urllib.parse, urllib.request

args = sys.argv[1:]
site, out = args[0], args[1]
opt = {args[i][2:]: args[i + 1] for i in range(2, len(args) - 1, 2)}
count, min_bytes, ns, prefix = int(opt.get('count', 100)), int(opt.get('min-bytes', 6000)), opt.get('namespace', '0'), opt.get('prefix', '')
os.makedirs(out, exist_ok=True)
path = os.path.join(out, 'articles.jsonl')
have = set()
if os.path.exists(path):
    for line in open(path, encoding='utf8'):
        have.add(json.loads(line)['pageid'])
api = f'https://{site}/w/api.php'
PAUSE = float(opt.get('pause', 2))
UA = 'dataset-import/1.0 (research corpus build; python urllib)'

def get(params):
    params = {**params, 'format': 'json', 'formatversion': '2'}
    req = urllib.request.Request(api + '?' + urllib.parse.urlencode(params), headers={'User-Agent': UA})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode('utf8'))
        except Exception as e:
            print('retry', attempt, e, file=sys.stderr); time.sleep(60 * (attempt + 1))
    raise SystemExit('API failed')

seen = set()
with open(path, 'a', encoding='utf8') as f:
    while len(have) < count:
        r = get({'action': 'query', 'list': 'random', 'rnnamespace': ns, 'rnlimit': '500'})
        ids = [p['id'] for p in r['query']['random'] if p['id'] not in seen and p['title'].startswith(prefix)]
        seen.update(ids)
        time.sleep(PAUSE)
        for i in range(0, len(ids), 50):
            info = get({'action': 'query', 'prop': 'info', 'pageids': '|'.join(map(str, ids[i:i + 50]))})
            time.sleep(PAUSE)
            big = [p for p in info['query']['pages'] if p.get('length', 0) >= min_bytes and 'redirect' not in p and p['pageid'] not in have]
            for p in big:
                if len(have) >= count: break
                e = get({'action': 'query', 'prop': 'extracts|revisions', 'rvprop': 'ids', 'explaintext': '1', 'exsectionformat': 'wiki', 'pageids': str(p['pageid'])})
                time.sleep(PAUSE)
                page = e['query']['pages'][0]
                text = page.get('extract') or ''
                if len(text) < 1500: continue
                rec = {'title': page['title'], 'pageid': page['pageid'], 'revid': page['revisions'][0]['revid'] if page.get('revisions') else None,
                       'url': f'https://{site}/wiki/' + urllib.parse.quote(page['title'].replace(' ', '_')), 'length': p['length'], 'text': text}
                f.write(json.dumps(rec, ensure_ascii=False) + '\n'); f.flush()
                have.add(page['pageid'])
            print(site, len(have), 'of', count, file=sys.stderr)
