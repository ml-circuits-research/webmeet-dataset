# Fetches only the instruction texts of MagicBrush (osunlp/MagicBrush, CC BY 4.0) through the Hugging Face
# datasets-server rows API, so that none of its 30 GB of images is downloaded (the API returns links to the images,
# not the images). Writes one JSON line per row {split, img_id, turn_index, instruction} to <out-dir>/rows.jsonl.
#   python3 -I tools/nlu-import/fetch-magicbrush.py imported/_downloads/magicbrush
import json, sys, time, urllib.request, urllib.error, os
out_dir = sys.argv[1]
API = 'https://datasets-server.huggingface.co/rows?dataset=osunlp/MagicBrush&config=default&split={split}&offset={offset}&length={length}'
with open(os.path.join(out_dir, 'rows.jsonl'), 'w') as out:
    for split in ('test', 'dev', 'train'):
        offset, length = 0, 64
        while True:
            for attempt in range(12):
                try:
                    with urllib.request.urlopen(API.format(split=split, offset=offset, length=length), timeout=90) as r:
                        page = json.load(r)
                    break
                except urllib.error.HTTPError as e:   # 422: the page's images exceed the server's scan limit; ask for fewer rows
                    if e.code == 422 and length > 1: length = max(1, length // 2); continue
                    print('retry', split, offset, e, file=sys.stderr); time.sleep(5 * (attempt + 1))
                except Exception as e:
                    print('retry', split, offset, e, file=sys.stderr); time.sleep(5 * (attempt + 1))
            else:
                raise SystemExit(f'failed at {split} {offset}')
            rows = page.get('rows', [])
            for row in rows:
                r = row['row']
                out.write(json.dumps({'split': split, 'img_id': r['img_id'], 'turn_index': r['turn_index'], 'instruction': r['instruction']}) + '\n')
            out.flush()
            offset += len(rows)
            if not rows or offset >= page.get('num_rows_total', 0): break
        print(split, offset, length, file=sys.stderr)
