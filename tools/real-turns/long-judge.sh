#!/bin/sh
# Long-segment run (2026-12-05): DeepSeek deepseek-v4-1-flash-1017 through Mistral Vibe judges, verdict mode of
# judge-batch.mjs, thinking low, ROWS rows a call, P packets at a time; only rows not judged yet.
#   sh tools/real-turns/long-judge.sh spacy [P=2] [ROWS=50]   spaCy's circuits: long/spacy/NNNN.csv -> NNNN.verdicts.jsonl
#   sh tools/real-turns/long-judge.sh write [P=2] [ROWS=50]   the circuits Codex wrote: long/write/NNNN.circuits.jsonl
# route-segments.mjs export takes the accepted ones (judge-deepseek, judge-deepseek-written). Usage limit: file long/<stage>/stop-judge.
set -eu
cd "$(dirname "$0")/../.."
stage=$1; P=${2:-2}; ROWS=${3:-50}; work=imported/_work/real-segments-v1/long/$stage
judge=../soplang-nlu/tests/benchmark/syntax/codex/judge-batch.mjs
rm -f $work/stop-judge
ls $work/[0-9][0-9][0-9][0-9].csv | xargs -P "$P" -I{} sh -c '
  f={}; base=${f%.csv}; csv=$base.judge.csv; [ -f '"$work"'/stop-judge ] && exit 0
  if [ '"$stage"' = write ]; then src=$base.circuits.jsonl; [ -f "$src" ] || exit 0; else src=$f; fi
  python3 -I -c "
import csv,json,sys,os
done=set()
v=sys.argv[1]+\".verdicts.jsonl\"
if os.path.exists(v): done={json.loads(l)[\"n\"] for l in open(v) if l.strip()}
src=sys.argv[3]
rows=[json.loads(l) for l in open(src) if l.strip()] if src.endswith(\".jsonl\") else [dict(r, n=int(r[\"n\"])) for r in csv.DictReader(open(src, newline=\"\"))]
w=csv.writer(open(sys.argv[2],\"w\",newline=\"\")); w.writerow([\"n\",\"text\",\"sop\"])
for r in rows:
    if r[\"n\"] not in done and r.get(\"sop\"): w.writerow([r[\"n\"],r[\"text\"],r[\"sop\"]])
" "$base" "$csv" "$src"
  [ $(wc -l < "$csv") -gt 1 ] && { node '"$judge"' "$csv" --engine vibe --model deepseek-v4-1-flash-1017 --effort low --mode verdict --rows '"$ROWS"' --out "$base.verdicts.jsonl" < /dev/null || { [ $? -eq 3 ] && touch '"$work"'/stop-judge; }; } || true
'
