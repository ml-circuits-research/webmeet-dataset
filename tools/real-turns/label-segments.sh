#!/bin/sh
# Label the real SEGMENT pool (tools/real-turns/segments.mjs) through write-batch.mjs, P packets at a time, sources
# interleaved by packet number so a run stopped by a usage limit still covers every source. Resumable.
#   sh tools/real-turns/label-segments.sh [P=4] [ROWS=60] [ENGINE=claude|codex] [EFFORT=low]
set -eu
cd "$(dirname "$0")/../.."
P=${1:-4}; ROWS=${2:-60}; ENGINE=${3:-claude}; EFFORT=${4:-low}; [ "$ENGINE" = claude ] && MODEL=opus || MODEL=gpt-6.2-sol
work=imported/_work/real-segments-v1; pool=$work/pool
writer=../soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs
for s in wildchat oasst2 gsm8k; do mkdir -p "$work/$s"; done
for k in $(seq -w 1 9999 | head -400); do for s in wildchat oasst2 gsm8k; do f="$pool/$s/$k.csv"; [ -f "$f" ] && echo "$f"; done; done |
xargs -P "$P" -I{} sh -c '
  f={}; s=$(basename $(dirname "$f")); name=$(basename "$f" .csv)
  [ -f '"$work"'/stop ] && exit 0
  node '"$writer"' "$f" --engine '"$ENGINE"' --model '"$MODEL"' --effort '"$EFFORT"' --rows '"$ROWS"' --out '"$work"'/$s/$name.circuits.jsonl < /dev/null || { [ $? -eq 3 ] && touch '"$work"'/stop; }
'
