# Verified without a judge

`2026-11-29-rule-b.jsonl`: messages whose label is spaCy's circuit, accepted without a judge by rule B of the
calibration (soplang-nlu `eval-results/2026-11-28-calibration/README.md`): spaCy and rVSS a19b write the same circuit,
and the earlier agreement label already was spaCy's circuit with a ModernBERT verifier score >= 0.9, or another circuit
with a score >= 0.99 (then the label was changed to spaCy's circuit, `accepted_by` agreement, source `spacy+rvss`).
Estimated right 98.9% (lower bound 98.2%); a fresh random 300 judged by Codex: 295 accepted (98.3%), published in
`judged/2026-11-29-codex-ruleb-check.jsonl`. Caveat: rVSS a19b had trained on these texts.
