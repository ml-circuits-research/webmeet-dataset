# Judged semantic-goal circuits

The semantic-goal layer of `soplang-nlu` reads a session and writes goal circuits (`soplang-nlu/docs/semantic-goal/README.md`). This folder holds what a judge decided about them:

- every goal circuit a judge read, accepted or rejected, with the verdict of each wire, the reason, the judge and the date;
- every reference decision of the rules (what a pronoun, a "the X", a "one" or a fragment means) that a judge checked.

A later run looks a circuit up here first and asks a judge only about circuits that have no verdict yet under the same rules. Labels, new labelled rows and accepted variants are not here: they are columns of the CSV files in `../../../semantic-goal/`.

## The format

Each `*.jsonl` file holds the lines of one run (its name, which starts with the date). A line is one record. `kind` says which.

**Goal records** (`kind` = `goal`):

| Field | Content |
| --- | --- |
| `context`, `input` | The session before the input and the input, exactly as in the dataset or benchmark row. Rows are found by this text. |
| `sop` | The goal circuit the judge read. |
| `core` | `goalCore(sop)` of `soplang-nlu/lib/semantic-goal.mjs`: what the circuit says, with the names and order of its wires set aside. |
| `verdict` | `accepted`, `rejected`, or `incomplete` (the judge did not answer for every wire). |
| `grade` | `L8` for an accepted circuit. For a rejected one, the cause of its first wrong wire: `type`, `role`, `reference`, `missing`, `invented`, `grammar`, `form`, `link` or `other`; or `goal-merged`, `goal-split`, `goal-none` when only the goal as a whole is wrong. |
| `note` | The reason: the wire, its cause, the words of the input concerned and why. Empty for an accepted circuit. |
| `wires` | The verdict of each wire of the goal itself: `{id, ok, cause, words, why}`. Copies of linked goals are not judged. |
| `goal_ok`, `goal_cause` | Whether the circuit is one goal of the input (not merged, split or invented). |
| `judge` | The model that judged. |
| `rules` | The text of the judge's rules: `judge-rules <hash>` (the first 12 hex digits of the SHA-256 of the rules text, `soplang-nlu/tests/benchmark/semantic-goal/judge-rules.mjs`), or `convert-types prompt v1`. `judge-rules 4391197806dc` knows six wire types (step 1); `judge-rules c0e2561f51ee` knows all twenty (from 2026-12-07). |
| `date`, `run` | When, and the run that produced the line (also the name of the file). |
| `source` | Who wrote the circuit: `goal-rules <tag> (<commit>)` for the rules baseline, `convert-types (rule: …)` for a type conversion. |
| `appeal` | Only on the verdict of a second judge: `true` when the goal was not accepted by the local judge and went once to DeepSeek (`deepseek-v4-1-flash-1017` through Vibe; the owner's judging scheme, `soplang-nlu/tests/benchmark/semantic-goal/run-official.mjs`). It is kept beside the first verdict and is the final one. |
| `conversion` | Only for a type conversion: the label column (`goal1` …), the old circuit, the old and the proposed type, the rule. The record's `sop` is the proposed circuit; `accepted` means the new type was taken into the column `typed`. |

**Reference records** (`kind` = `reference`):

| Field | Content |
| --- | --- |
| `context`, `input`, `piece` | The session, the input and the sentence of the input where the word stands. |
| `word`, `decision` | The word, and the kind of decision: `reference` (a pronoun), `definite` ("the X"), `one-anaphora`, `fragment`. |
| `chosen`, `chosen_at` | What the rules chose (empty: left undecided, outside the text) and where it was said. |
| `where`, `means` | The judge's blind answer: `same` sentence, another `sentence` of the input, an earlier `message`, `outside` the text, `none`; and what it means. |
| `verdict`, `note` | `accepted` when the judge says the rules' choice is right; the judge's reason otherwise. |
| `judge`, `rules`, `date`, `run`, `source` | As above; `rules` is `reference-probe v1`. |

A goal is the same when `context`, `input`, `sop` and `rules` are equal; a reference when `context`, `input`, `decision`, `word`, `piece`, `chosen` and `rules` are. Each is written once: a later run that meets it again reads the verdict here.

## Who writes the files

`soplang-nlu/tests/benchmark/semantic-goal/local-wire-judge.mjs` (wires and reference probes, through `judged-store.mjs`) and `convert-types.mjs judge`. The files are not edited by hand.

| File | Lines |
| --- | --- |
| `2026-12-07-semantic-goal-step1.jsonl` | Step 1: the rules on benchmark 1 with four syntax readers, six-type judge; moved from `soplang-nlu` |
| `2026-12-07-semantic-goal-step2.jsonl` | Step 2: the rule fixes one by one; moved from `soplang-nlu` |
| `2026-12-07-semantic-goal-judge-cache.jsonl` | Goals of trial runs that only the judge's cache held; moved from `soplang-nlu` |
| `2026-12-07-convert-types.jsonl` | The type conversion of the labels (484 proposals, 360 accepted); moved from `soplang-nlu` |
| `2026-12-07-semantic-goal-step3.jsonl` | Step 3: the session registry and the context fixes |
| `2026-12-07-semantic-goal-mining.jsonl` | Step 3: real examples of `declaration`, `answer` and `topic` checked wire by wire |
| `2026-12-07-oracle-hints.jsonl` | Oracle (perfect) segmenter hints on benchmark 1, evaluation only: the goals and references of the rules with hints computed from the labels (`soplang-nlu/eval-results/2026-12-07-oracle-hints`) |
