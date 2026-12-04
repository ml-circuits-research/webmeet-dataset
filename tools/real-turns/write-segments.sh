#!/bin/sh
# Codex writes a circuit for the real segments that have no accepted reader circuit (the list of
# route-segments.mjs write-list: imported/_work/real-segments-v1/write/<source>/NNNN.csv), P packets at a time, WildChat
# first, then oasst2, GSM8K. Resumable (write-batch.mjs reads its output back). A usage limit stops the run cleanly
# (file write/stop). Then a Claude Opus judge grades the circuits:  sh tools/real-turns/judge-written.sh
#   sh tools/real-turns/write-segments.sh [P=3] [ROWS=60] [EFFORT=low]
set -eu
cd "$(dirname "$0")/../.."
P=${1:-3}; ROWS=${2:-60}; EFFORT=${3:-low}
work=imported/_work/real-segments-v1/write; writer=../soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs
rm -f $work/stop
for s in wildchat oasst2 gsm8k; do ls $work/$s/[0-9][0-9][0-9][0-9].csv 2>/dev/null; done | xargs -P "$P" -I{} sh -c '
  f={}; [ -f '"$work"'/stop ] && exit 0
  node '"$writer"' "$f" --engine codex --model gpt-6.2-sol --effort '"$EFFORT"' --rows '"$ROWS"' --out "${f%.csv}.circuits.jsonl" < /dev/null || { [ $? -eq 3 ] && touch '"$work"'/stop; }
'
