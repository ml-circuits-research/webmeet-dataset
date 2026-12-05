#!/bin/sh
# Long-segment run (2026-12-05): Codex gpt-6.2-sol writes circuits for the selected segments that have no accepted
# spaCy circuit (route-segments.mjs long-write-list: imported/_work/real-segments-v1/long/write/NNNN.csv), P packets at a
# time, ROWS rows a call, low effort as in write-segments.sh. Resumable; a usage limit stops the run (file long/write/stop).
# Then DeepSeek judges them:  sh tools/real-turns/long-judge.sh write
#   sh tools/real-turns/long-write.sh [P=3] [ROWS=70] [EFFORT=low]
set -eu
cd "$(dirname "$0")/../.."
P=${1:-3}; ROWS=${2:-70}; EFFORT=${3:-low}
work=imported/_work/real-segments-v1/long/write; writer=../soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs
rm -f $work/stop
ls $work/[0-9][0-9][0-9][0-9].csv | xargs -P "$P" -I{} sh -c '
  f={}; [ -f '"$work"'/stop ] && exit 0
  node '"$writer"' "$f" --engine codex --model gpt-6.2-sol --effort '"$EFFORT"' --rows '"$ROWS"' --out "${f%.csv}.circuits.jsonl" < /dev/null || { [ $? -eq 3 ] && touch '"$work"'/stop; }
'
