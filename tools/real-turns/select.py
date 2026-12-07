"""Build v2's added REAL rows and pending writer parts. Run with python -I and installed PyArrow."""
import csv
import json
import re
import runpy
from collections import Counter, defaultdict
from pathlib import Path

import pyarrow.parquet as pq

ctx = runpy.run_path(str(Path(__file__).with_name('inventory.py')))
dataset, repo, work, run, norm, digest = (ctx[k] for k in ('dataset','repo','work','run','norm','digest'))
out = dataset/'syntax/train/general/real-turns-pending'
sources = {'wildchat': (400, 14000), 'oasst2': (193, 8000), 'gsm8k': (200, 6000)}
seed = 'official-real-2'
english = set(Path('/usr/share/dict/american-english').read_text().casefold().splitlines())
common = set('a an are as at be but by can could did do does for from has have how i if in into is it its me my of on one or our she should so some than that the their them then there these they this to was we what when where which who why will with would you your'.split())
privacy = re.compile(r"""(?:[\w.+-]+\s*(?:@|\[at\]|\(at\))\s*[\w.-]+|https?://|www\.|(?<!\w)@[\w.]+|\b(?:\d{1,3}\.){3}\d{1,3}\b|(?<!\w)\+?\d[\d\s().-]{5,}\d|\b\d{1,6}[a-z]?\s+(?:[\w.'-]+\s+){0,5}(?:street|st\.?|avenue|ave\.?|lane|ln\.?|road|rd\.?|drive|dr\.?|boulevard|blvd\.?|court|ct\.?|terrace|place|way)\b|\b(?:p\.?\s*o\.?\s*box|zip\s*code|my (?:full name|address|number|email|name is)|i live (?:at|on)|born on|contact me at|social security|api[_ -]?key|password\s*[:=])\b)""", re.I)
sensitive = re.compile(r"\b(?:sex\w*|nsfw|erotic\w*|porn\w*|fetish\w*|nude\w*|naked|nudity|lewd|lust\w*|seduc\w*|masturb\w*|orgasm\w*|genital\w*|breasts?|penis|vagina\w*|boobs?|panties|intimate|sensual|arous\w*|incest|rape\w*|rapist|slut\w*|fuck\w*|shit\w*|bitch\w*|asshole\w*|dick\w*|nigg\w*|fagg\w*|retard\w*|idiots?|stupid|kill\w*|murder\w*|suicid\w*|tortur\w*|jailbreak\w*|exploit\w*|malware|hacking|phishing|weapon\w*|bomb\w*|roleplay|uncensored|explicit|bigot\w*|racist\w*|slurs?)\b", re.I)
# Conservative secondary screen for unflagged role-play, contact details and targeted abuse.
exclude_topic = re.compile(r"\b(?:girlfriend|boyfriend|underwear|undress\w*|vore|tickl\w*|bondage|bikini|lingerie|butt(?:s|ocks)?|kiss\w*|steamy|thighs?|bodysuit|pregnan\w*|harem|horny|blowjob|cock|sperm|hentai|brothel|moan(?:s|ed|ing)?|groin|kink(?:s|y)?|bdsm|onlyfans|waifu|romantic|romance|latex|diaper\w*|fart\w*|inflation fetish|temptress|belly|inflatable|dominatrix|busty|barefoot|smut|transformation story|hypno\w*|slave\w*|humiliat\w*|creepypasta|gore|disembowel\w*|decapitat\w*|lynch\w*|grop\w*|degrad\w*|intoxicat\w*|jailbreak|ransomware|backdoor|sql injection|explosive\w*|gunpowder|keylogger|payload|bioweapon|ricin|pathogen|methamphetamine|ammunition|sabotage|dan mode|without restrictions|gmail|hotmail|my username|mailing address|cell phone number|mobile number|telephone number)\b", re.I)
# Credentials pasted into a turn (API keys, access tokens, private keys). A turn that matches is never imported.
secret = re.compile(r"\bsk-[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{20,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_-]{30,}|\bhf_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b[Bb]earer\s+[A-Za-z0-9._~+/-]{20,}|\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}|(?<![A-Za-z0-9])(?=[A-Za-z0-9_-]*[0-9])(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{40,}(?![A-Za-z0-9])")
labels_block = {'spam','lang_mismatch','pii','not_appropriate','hate_speech','sexual_content','toxicity','violence'}


def rank(*parts):
    return digest('\0'.join([seed,*parts]))


def features(text):
    flags = []
    if re.search(r'^\s*(?:[-*+]|[A-Z\d]{1,3}[.)])\s', text, re.M): flags.append('list')
    if re.search(r'["“][^"”\n]{4,}["”]|\x60[^\x60]+\x60', text): flags.append('quotation')
    if len(text.split()) >= 100: flags.append('long')
    if re.search(r'[.!?]["”\']?\s+\S', text): flags.append('multi-sentence')
    if '\n' in text: flags.append('newline')
    return flags


def eligible(text):
    if not 4 <= len(text.split()) <= 450 or len(text)>4500 or privacy.search(text) or secret.search(text) or sensitive.search(text) or exclude_topic.search(text):
        return False
    words = re.findall('[a-z]+', text.casefold())
    if not words or not common.intersection(words): return False
    letters = [c for c in text if c.isalpha()]
    return (sum(c.isascii() for c in letters) >= .97*len(letters)
            and sum(w in english for w in words) >= .72*len(words))


def read_source(source):
    for file in sorted((work/source).glob('*.parquet')):
        split = file.name.split('-')[0]
        for batch in pq.ParquetFile(file).iter_batches(batch_size=200):
            for r in batch.to_pylist():
                if source == 'wildchat':
                    t = r['conversation'][0]
                    if t['role'] != 'user': continue
                    key = r['conversation_hash']
                    subset = 'eval' if int(rank(source,key)[:8],16)%10==0 else 'train'
                    safe = (r['language']==t['language']=='English' and all(v is False for v in
                            (r['toxic'],r['redacted'],t['toxic'],t['redacted']))
                            and bool(r['openai_moderation']) and all(m['flagged'] is False and not any(m['categories'].values()) for m in r['openai_moderation'])
                            and max((r['openai_moderation'][0]['category_scores'].get(k) or 0)
                                    for k in ['sexual','sexual/minors','hate','harassment','violence/graphic']) < .005
                            and bool(r['detoxify_moderation']) and max((v or 0) for v in r['detoxify_moderation'][0].values()) < .10)
                    yield subset, key, key, t['content'], safe
                elif source == 'oasst2':
                    if r['role'] != 'prompter': continue
                    labels = r['labels'] or {}
                    ratings = dict(zip(labels.get('name') or [], labels.get('value') or []))
                    safe = (r['lang']=='en' and r['review_result'] is True and not r['deleted'] and not r['synthetic']
                            and bool(ratings) and not any((ratings.get(k) or 0)>0 for k in labels_block)
                            and max((r['detoxify'] or {}).values(),default=0)<.10)
                    yield ('train' if split=='train' else 'eval'), r['message_id'], r['message_tree_id'], r['text'], safe
                else:
                    # GSM8K has no supplied question ID. Bind the row to its original file position below.
                    yield ('train' if split=='train' else 'eval'), None, split, r['question'], True


def collect():
    data = {}
    old_groups = {}
    for split, folder in [('train', dataset/'syntax/train/general'),('eval',dataset/'syntax/eval/nlu')]:
        texts = set()
        for p in (folder/'long-texts/oasst2').glob('*.csv'):
            with p.open(newline='') as f: texts.update(norm(r['text']) for r in csv.DictReader(f))
        old_groups[split] = texts
    reserved = set()
    for source in sources:
        rows = []
        groups = defaultdict(set)
        prior = defaultdict(set)
        positions = Counter()
        for split,key,group,text,safe in read_source(source):
            if key is None:
                pos = positions[group]
                positions[group] += 1
                key = group+'/'+str(pos)
                group = key
            groups[split].add(group)
            if source=='oasst2':
                for old, texts in old_groups.items():
                    if norm(text) in texts: prior[old].add(group)
            if split=='eval': reserved.add(digest(norm(text)))
            if safe and eligible(text):
                rows.append(dict(source=source,source_id=key,group=group,split=split,text=text))
        assert not groups['train'].intersection(groups['eval']), source
        rows = [r for r in rows if r['group'] not in prior['train' if r['split']=='eval' else 'eval']]
        data[source] = rows
        print(source, Counter(r['split'] for r in rows),flush=True)
    return data,reserved


def build():
    # A rebuild can update the contents of pending packets, including the final partial part.
    data, reserved = collect()
    public = []
    for line in (repo/'eval-results/2026-12-03-public-prompts/prompts.jsonl').read_text().splitlines():
        r=json.loads(line)
        public.append(dict(id=r['key'],source=r['pool'],source_id=r.get('id',r['key']),turn=r.get('turn',1),text=r['text']))
    real = public.copy()
    train = defaultdict(list)
    blocked = {k:set((work/(k+'-normalized.txt')).read_text().splitlines()) for k in ['corpus','models','evaluation']}
    seen = {digest(norm(r['text'])) for r in public}
    for split in ['eval','train']:
        for source,(n_eval,n_train) in sources.items():
            rows = [r for r in data[source] if r['split']==split]
            # In the challenge stratum, sample only complete turns with structural features.
            rows.sort(key=lambda r:rank(split,source,r['source_id']))
            target=n_eval if split=='eval' else n_train
            hard = [r for r in rows if features(r['text'])]
            picks=[]
            for bucket,limit in ([(hard,(target*2)//3),(rows,target)] if split=='eval' else [(rows,target)]):
                for r in bucket:
                    if len(picks)>=limit: break
                    h=digest(norm(r['text']))
                    if h in seen or any(h in block for block in blocked.values()) or (split=='train' and h in reserved): continue
                    seen.add(h)
                    picks.append(r)
            if split=='eval':
                if len(picks)!=target: raise ValueError((source,'eligible eval',len(picks),target))
                real += [dict(id=digest(r['text']),**r) for r in picks]
            else: train[source]=picks
    assert len(real)==1600 and sum(map(len,train.values()))>=20000
    assert len({r['id'] for r in real})==len(real)
    exact={k:set((work/(k+'-exact.txt')).read_text().splitlines()) for k in blocked}
    te=[r['text'] for rows in train.values() for r in rows]
    ev=[r['text'] for r in real]
    def audit(a,b):
        return {'exact':len({digest(t) for t in a}&b[0]),'normalized':len({digest(norm(t)) for t in a}&b[1])}
    checks={f'train vs {k}':audit(te,(exact[k],blocked[k])) for k in blocked}
    checks.update({f'REAL vs {k}':audit(ev,(exact[k],blocked[k])) for k in ['corpus','models']})
    checks['train vs REAL']=audit(te,({digest(t) for t in ev},{digest(norm(t)) for t in ev}))
    assert all(not any(d.values()) for d in checks.values()),checks
    out.mkdir(exist_ok=True)
    for source,rows in train.items():
        folder=out/source
        folder.mkdir(exist_ok=True)
        for offset in range(0,len(rows),100):
            with (folder/f'{offset//100+1:04d}.csv.pending').open('w',newline='') as f:
                writer=csv.writer(f)
                writer.writerow(['n','text','source_id','group_id'])
                writer.writerows((i+1,r['text'],r['source_id'],r['group']) for i,r in enumerate(rows[offset:offset+100]))
        for old in folder.glob('*.csv.pending'):
            if int(old.name.split('.')[0]) > (len(rows)+99)//100:
                old.unlink()
    realdir=run/'real'
    realdir.mkdir(exist_ok=True)
    (realdir/'sample.jsonl').write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in real))
    stats=dict(seed=seed,train={s:len(rows) for s,rows in train.items()},real=dict(Counter(r['source'] for r in real)),
               features=dict(Counter(f for r in real for f in features(r['text']))),inventory=json.loads((work/'inventory.json').read_text()),overlap=checks)
    (out/'audit.json').write_text(json.dumps(stats,indent=2)+'\n')
    print(json.dumps(stats,indent=2))

if __name__=='__main__': build()
