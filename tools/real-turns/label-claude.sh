#!/bin/sh
# Label the real-turn pool with Claude Opus through write-batch.mjs --engine claude (one print-mode call per batch of
# rows, no tools), P packets at a time, sources interleaved (wildchat, oasst2, gsm8k by packet number) so that a run
# stopped by a usage limit still covers every source. Resumable: write-batch.mjs reads its output back.
#   sh tools/real-turns/label-claude.sh [P=6] [ROWS=25] [ORDER=forward|reverse] [ENGINE=claude|codex] [EFFORT=low|medium|high]
# A second runner in reverse order adds workers without touching the packets the first one is on.
set -eu
cd "$(dirname "$0")/../.."
P=${1:-6}; ROWS=${2:-25}; ORDER=${3:-forward}; ENGINE=${4:-claude}; EFFORT=${5:-low}; [ "$ENGINE" = claude ] && MODEL=opus || MODEL=gpt-6.2-sol
pool=syntax/train/general/real-turns-pending; work=imported/_work/real-turns-v2
writer=../soplang-nlu/tests/benchmark/syntax/codex/write-batch.mjs
for s in wildchat oasst2 gsm8k; do mkdir -p "$work/$s"; done
for k in $(seq -w 1 142); do for s in wildchat oasst2 gsm8k; do
  f="$pool/$s/00$k.csv.pending"; [ -f "$f" ] || f="$pool/$s/0$k.csv.pending"; [ -f "$f" ] && echo "$f"
done; done | awk '!seen[$0]++' | { if [ "$ORDER" = reverse ]; then tac; else cat; fi; } | xargs -P "$P" -I{} sh -c '
  f={}; s=$(basename $(dirname "$f")); name=$(basename "$f" .csv.pending)
  [ -f '"$work"'/stop ] && exit 0
  node '"$writer"' "$f" --engine '"$ENGINE"' --model '"$MODEL"' --effort '"$EFFORT"' --rows '"$ROWS"' --out '"$work"'/$s/$name.circuits.jsonl || { [ $? -eq 3 ] && touch '"$work"'/stop; }
'
