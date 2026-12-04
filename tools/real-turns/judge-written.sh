#!/bin/sh
# A judge grades the circuits Codex wrote for real segments (write-segments.sh): Codex gpt-6.2-sol, medium effort, verdict
# mode of judge-batch.mjs (verdict and a few words per row, 50 rows a call, a fresh call that does not see the writer's
# reasoning); only rows not judged yet. Output <packet>.verdicts.jsonl next to <packet>.circuits.jsonl;
# route-segments.mjs export takes the accepted ones as accepted_by=judge-codex-written. A usage limit stops the run
# (file write/stop-judge). An earlier Claude Opus judge proved too lenient; its verdicts are kept as
# <packet>.opus-verdicts.jsonl for the comparison and not used.
#   sh tools/real-turns/judge-written.sh [P=1]
set -eu
cd "$(dirname "$0")/../.."
P=${1:-1}; work=imported/_work/real-segments-v1/write; judge=../soplang-nlu/tests/benchmark/syntax/codex/judge-batch.mjs
rm -f $work/stop-judge
for s in wildchat oasst2 gsm8k; do ls $work/$s/*.circuits.jsonl 2>/dev/null; done | xargs -P "$P" -I{} sh -c '
  c={}; base=${c%.circuits.jsonl}; csv=$base.judge.csv; [ -f '"$work"'/stop-judge ] && exit 0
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
  [ $(wc -l < "$csv") -gt 1 ] && { node '"$judge"' "$csv" --model gpt-6.2-sol --effort medium --mode verdict --rows 50 --out "$base.verdicts.jsonl" < /dev/null || { [ $? -eq 3 ] && touch '"$work"'/stop-judge; }; } || true
'
