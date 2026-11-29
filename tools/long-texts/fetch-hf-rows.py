"""Fetches random articles of the Hugging Face dataset wikimedia/wikipedia (plain text of the Wikipedia dumps) through the
public datasets-server JSON API: data only, no code of the dataset is run, no parquet reader needed.
  python3 -I tools/long-texts/fetch-hf-rows.py <config> <out-dir> --count N [--min-chars 6000] [--seed s]
config: 20231101.simple (Simple English Wikipedia) or 20231101.en (English Wikipedia).
Writes <out-dir>/hf-articles.jsonl: {title, pageid, url, text, config}; appends, so an interrupted run continues. Pages of
100 rows at random offsets (seeded); at most 2 articles of at least --min-chars characters are kept from a page. One request
every 2 seconds, a generic user agent."""
import json, os, random, sys, time, urllib.parse, urllib.request

args = sys.argv[1:]
config, out = args[0], args[1]
opt = {args[i][2:]: args[i + 1] for i in range(2, len(args) - 1, 2)}
count, min_chars = int(opt.get('count', 100)), int(opt.get('min-chars', 6000))
rng = random.Random(opt.get('seed', 'long-2026-11-29') + config)
os.makedirs(out, exist_ok=True)
path = os.path.join(out, 'hf-articles.jsonl')
have = set()
if os.path.exists(path):
    for line in open(path, encoding='utf8'): have.add(json.loads(line)['pageid'])
UA = 'dataset-import/1.0 (research corpus build; python urllib)'
base = 'https://datasets-server.huggingface.co/rows'


def get(offset):
    q = urllib.parse.urlencode({'dataset': 'wikimedia/wikipedia', 'config': config, 'split': 'train', 'offset': offset, 'length': 100})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(base + '?' + q, headers={'User-Agent': UA}), timeout=120) as r:
                return json.loads(r.read().decode('utf8'))
        except Exception as e:
            print('retry', attempt, e, file=sys.stderr); time.sleep(30 * (attempt + 1))
    raise SystemExit('datasets-server failed')


total = get(0)['num_rows_total']
with open(path, 'a', encoding='utf8') as f:
    while len(have) < count:
        page = get(rng.randrange(0, total - 100))
        time.sleep(2)
        long = [r['row'] for r in page['rows'] if len(r['row']['text']) >= min_chars and r['row']['id'] not in have]
        for row in rng.sample(long, min(2, len(long))):                       # at most 2 per page: neighbours in a dump are often alike
            if len(have) >= count: break
            f.write(json.dumps({'title': row['title'], 'pageid': row['id'], 'url': row['url'], 'text': row['text'], 'config': config}, ensure_ascii=False) + '\n')
            have.add(row['id'])
        f.flush()
        print(config, len(have), 'of', count, file=sys.stderr)
