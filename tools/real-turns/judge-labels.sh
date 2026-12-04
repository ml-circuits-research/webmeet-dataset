#!/bin/sh
# Judge the written real-turn labels (imported/_work/real-turns-v2/<source>/<packet>.circuits.jsonl) with Codex,
# P packets at a time, WildChat first, then oasst2, GSM8K last; only rows not judged yet. Output <packet>.verdicts.jsonl next to the circuits; only labels a
# judge accepts go into training.   sh tools/real-turns/judge-labels.sh [P=2] [WORK=imported/_work/real-turns-v2]
# WORK=imported/_work/real-segments-v1 judges the segment labels (tools/real-turns/label-segments.sh).
set -eu
cd "$(dirname "$0")/../.."
P=${1:-2}; work=${2:-imported/_work/real-turns-v2}; judge=../soplang-nlu/tests/benchmark/syntax/codex/judge-batch.mjs
for s in wildchat oasst2 gsm8k; do ls $work/$s/*.circuits.jsonl 2>/dev/null; done | xargs -P "$P" -I{} sh -c '
  c={}; base=${c%.circuits.jsonl}; csv=$base.judge.csv
  python3 -I -c "
import csv,json,sys,os
done=set()
v=sys.argv[1]+\".verdicts.jsonl\"
if os.path.exists(v): done={json.loads(l)[\"n\"] for l in open(v) if l.strip()}
w=csv.writer(open(sys.argv[2],\"w\",newline=\"\")); w.writerow([\"n\",\"text\",\"sop\"])
for l in open(sys.argv[3]):
    r=json.loads(l)
    if r[\"n\"] not in done: w.writerow([r[\"n\"],r[\"text\"],r[\"sop\"]])
" "$base" "$csv" "$c"
  [ $(wc -l < "$csv") -gt 1 ] && node '"$judge"' "$csv" --mode verdict --model gpt-6.2-sol --effort medium --rows 50 --out "$base.verdicts.jsonl" < /dev/null || true
'
