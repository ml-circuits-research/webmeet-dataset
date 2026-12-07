# English training examples for the December 2 syntax gaps

These 1,855 messages in 19 CSV files give examples of constructions that were sparse in the c5 training set. Each text comes from a published corpus. The tables below distinguish matches to the original surface probe from examples of the same grammatical construction retrieved by a broader search. Probe matches are lexical evidence and can still vary in syntax. Each row counts toward one gap.

## Sources and licences

| Source | Rows | Licence |
| --- | ---: | --- |
| [OpenAssistant contributors, OASST2 (Köpf et al., 2023). Reviewed human English prompter turns](https://huggingface.co/datasets/OpenAssistant/oasst2) | 134 | [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) |
| [Tatoeba contributors, English detailed sentence export. Individual contributors and links are in sources.jsonl](https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences_detailed.tsv.bz2) | 1,592 | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) |
| [Tatoeba contributors, English CC0 sentence export](https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences_CC0.tsv.bz2) | 129 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

The new rows are limited to CC0, attribution-only and Apache-2.0 sources. ShareAlike candidates were excluded. The text and its circuit carry the applicable row's source licence. [sources.jsonl](sources.jsonl) identifies each CSV row by filename, data-row number and SHA-256 of its text. It records the source group, licence, construction and self-check grade. The Tatoeba entries identify the original sentence and credit the named contributor for CC BY sentences. Changes comprise extraction of the message, whitespace normalization and the added syntax annotation. [Tatoeba licensing](https://tatoeba.org/en/downloads)

## Selection and labelling

The first search used the local English imports and their original training splits. It removed groups containing a benchmark message, normalized duplicates in the training and legacy layers, and texts also present in a reserved split of the same source. For Dolly and OpenAssistant, held-out source records or conversation trees were excluded whole. Synthesized nvBench requests were excluded from the import. Supplementary searches included NQ-Open's train split, Tatoeba's English text exports and question posts in the Stack Exchange data dump. The Stack Exchange data files were the per-site 7-Zip archives distributed in the [April 2024 public data dump](https://archive.org/details/stackexchange). The English Tatoeba exports were dated November 28, 2026. We read data files directly.

Retrieval used all 47 audit probes and targeted grammatical analogues. Candidates were shuffled with seed 20261202, preferring original-probe hits and rotating sources. Codex screened the retrieved text for English and construction fit. The final filter compared **every candidate with every held-out text**, including document text and sentences. It used case-folded NFKC letter/number tokens. Sharing at least 80% of the candidate's tokens excludes a row. The same test applies in the other direction for a benchmark text at least half as long as the candidate. Both multiset and distinct-token overlap were checked. A final lookup removed any normalized duplicate in the training, legacy or locked evaluation texts.

The writer was `tests/benchmark/syntax/codex/write-batch.mjs`, followed by `judge-batch.mjs --mode full`, both with `gpt-6.2-sol` at medium effort. The first two writing packets used the December 2 convention revision `49bb7d6`. Later writing packets and every full self-check used the dispute clarifications in `1f0a0b3`. The second pass accepted 1,690 published circuits as written. The other 165 use its validated correction. The two passes use the same model. Only rows with a valid final circuit and a full verdict are published. The selection scripts, regexes, packets and logs are in the local `imported/_work/gaps-2026-12-02/` directory.

## Construction coverage

The import covers 37 of the 47 constructions. Thirteen have at least 50 examples. Across 20 constructions, 334 rows match the original surface probe. The remaining 1,521 rows match the reviewed grammatical construction through a broader search.

| Audit row | Original search | Construction reviewed | Original probe hits | Other construction matches | Total |
| --- | --- | --- | ---: | ---: | ---: |
| banking77/0001.csv#76 | as much … as I/we asked/requested | An explicit comparison of amounts or measures using as … as followed by a clause or an elliptical clause. | 0 | 126 | 126 |
| banking77/0003.csv#94 | where has/have … come/gone | A where question about an origin or destination with an auxiliary and a main verb such as come or go. | 34 | 116 | 150 |
| banking77/0005.csv#76 | supposed to at sentence end | A stranded infinitival to with the action understood. | 44 | 140 | 184 |
| banking77/0012.csv#19 | am unsatisfied/unhappy/dissatisfied | Copular be followed by an adjective or adjectival participle describing a person's state or reaction. | 5 | 181 | 186 |
| banking77/0013.csv#38 | topping/topped off | A transitive separable verb with particle off, as in topping off an account, including comparable payment and device operations. | 3 | 150 | 153 |
| banking77/0014.csv#46 | keep/keeps/kept getting + participle | An iterative get-passive, or a preceding statement followed by a separate elliptical Why question. | 4 | 2 | 6 |
| massive/0001.csv#8 | R&B including spelling variants | An abbreviated multiword name with a conjunction or ampersand as part of the name. | 2 | 12 | 14 |
| massive/0003.csv#1 | possessive destination followed by weekday | A possessive place expression followed by the day or time of the visit. | 0 | 38 | 38 |
| massive/0008.csv#45 | spelled broadcast-style decimal | A spelled-out decimal expressing a single number, especially a frequency. | 0 | 3 | 3 |
| massive/0008.csv#85 | initial summarize | An imperative headed by summarize or summarise. | 23 | 0 | 23 |
| massive/0017.csv#78 | woodchuck | An actual tongue-twister or comparable repetition contrasting the same word as a noun and verb. | 0 | 7 | 7 |
| massive/0018.csv#14 | the twenty first | A spelled-out compound ordinal indicating a calendar date. | 3 | 35 | 38 |
| massive/0018.csv#79 | up to date | The fixed expression up to date or a comparable multiword status expression. | 71 | 25 | 96 |
| massive/0024.csv#89 | name that tune | A recognizable game or programme title with clause-like or imperative-shaped internal syntax. | 0 | 2 | 2 |
| massive/0027.csv#90 | play/hear/listen to + verb + pronoun title | A song, album or work identified by an imperative-shaped title, with a transitive verb and object pronoun. | 0 | 0 | 0 |
| massive/0030.csv#13 | plural word immediately before intended | A plural nominal described by a following reduced participial clause. | 4 | 68 | 72 |
| massive/0030.csv#65 | spelled number times spelled number | An arithmetic operation with explicit operands on either side of the operator. | 33 | 97 | 130 |
| massive/0031.csv#61 | Chicago Tribune | A multiword newspaper or publication name used as a single name. | 2 | 32 | 34 |
| massive/0031.csv#69 | chair class or AC train | A class of service modifying a ticket, seat, fare or vehicle in one nominal. | 0 | 6 | 6 |
| massive/0032.csv#47 | feeling + word + status | A short status or mood phrase naming the content to post, incorporating a participle and description. | 0 | 0 | 0 |
| massive/0035.csv#59 | coordinated currency names directly before exchange/conversion rate | Coordinated currency names jointly qualifying an exchange or conversion rate. | 0 | 1 | 1 |
| massive/0040.csv#92 | thousand … hundred and tens | A single large spelled-out number containing multiple scales or a hundred plus a tens component. | 7 | 95 | 102 |
| mtop/0001.csv#56 | what … been to is | An embedded what clause ending in a copula containing a second, relative clause modifying its subject. | 0 | 2 | 2 |
| mtop/0011.csv#70 | Boston Globe | A multiword press or broadcast outlet name in a news, reporting or media context. | 1 | 18 | 19 |
| mtop/0013.csv#16 | name/word + dotted initial + word | A person's forename, written middle initial and family name that belong together. | 84 | 0 | 84 |
| nvbench/0002.csv#20 | have taken place | The fixed verbal expression take place with perfect auxiliary or interrogative syntax. | 6 | 59 | 65 |
| nvbench/0002.csv#39 | max temperature reaches | A numerical threshold, with a measure subject and finite verb such as reaches or exceeds, inside a description. | 0 | 4 | 4 |
| nvbench/0004.csv#76 | max temperature reaches | A count of days/years/periods described by a clause in which a numerical measurement exceeds or reaches a threshold. | 0 | 1 | 1 |
| nvbench/0006.csv#25 | parenthetical bin | A parenthetical command modifying or interrupting an outer request. | 0 | 2 | 2 |
| nvbench/0006.csv#44 | worldwide gross the number | Two adjacent measure names in a terse chart specification, with the first not modifying the second. | 0 | 0 | 0 |
| nvbench/0006.csv#76 | rank [the] x axis | An additional chart command headed by rank, sort or order, following a separate request. | 0 | 0 | 0 |
| presto/0004.csv#2 | help me … and have someone … in one sentence | A causative have/get plus explicit embedded subject and another verb, following a coordinated request or action. | 0 | 4 | 4 |
| presto/0010.csv#37 | past due | An amount/payment described as past due or overdue. | 1 | 2 | 3 |
| presto/0011.csv#12 | what does … say … is, within one clause sequence | What extracted from an embedded copular clause under a reporting or belief verb in a matrix question. | 0 | 28 | 28 |
| presto/0021.csv#47 | going to … and then + word | Coordinated actions within the scope of going to or a comparable intention frame, second action subjectless. | 5 | 36 | 41 |
| presto/0023.csv#41 | necklace/necklaces | A branded or otherwise specifically named item of jewellery with the name attached to the jewellery nominal. | 1 | 0 | 1 |
| presto/0028.csv#95 | buy one get one | A buy-one-get-one or comparable multiword offer qualifying the product or deal. | 0 | 3 | 3 |
| smcalflow/0001.csv#63 | verb-initial name before event | A clause-like or verb-initial title modifying an event noun. | 0 | 0 | 0 |
| smcalflow/0003.csv#4 | wh place noun extracted across go/drive/walk/head/travel to | A fronted interrogative place nominal tied to a final preposition, preferably across an infinitive. | 0 | 45 | 45 |
| smcalflow/0007.csv#36 | initial Meeting + time + comma + I/we | A noun naming a scheduled activity with its time, followed by a separate first-person clause or request about it. | 0 | 0 | 0 |
| smcalflow/0008.csv#74 | what’s … look like within a clause | A question of the form what … look like, including contracted, finite or embedded forms. | 0 | 88 | 88 |
| smcalflow/0014.csv#12 | put … in followed by a time participle | A scheduling request with a separate participial starting/ending/duration clause modifying the event. | 0 | 0 | 0 |
| smcalflow/0015.csv#31 | initial Add + activity verb … to | An add/schedule request followed by a verb-initial activity title. | 0 | 0 | 0 |
| smcalflow/0017.csv#61 | initial Cancel + verb-initial name | A cancel/delete/move request followed by a verb-initial activity title. | 0 | 0 | 0 |
| smcalflow/0018.csv#82 | next/first event after | The next/first event identified relative to another named activity with after. | 0 | 0 | 0 |
| taskmaster-1/0001.csv#73 | mind + helping/showing/telling/finding/giving at a clause boundary | A shortened polite mind + gerund question or the full polite version. | 1 | 80 | 81 |
| taskmaster-1/0003.csv#70 | how late … until | An interrogative time expression linked to a stranded final until/till. | 0 | 13 | 13 |

## Outstanding constructions for the owner

- massive/0027.csv#90 — A song, album or work identified by an imperative-shaped title, with a transitive verb and object pronoun.
- massive/0032.csv#47 — A short status or mood phrase naming the content to post, incorporating a participle and description.
- nvbench/0006.csv#44 — Two adjacent measure names in a terse chart specification, with the first not modifying the second.
- nvbench/0006.csv#76 — An additional chart command headed by rank, sort or order, following a separate request.
- smcalflow/0001.csv#63 — A clause-like or verb-initial title modifying an event noun.
- smcalflow/0007.csv#36 — A noun naming a scheduled activity with its time, followed by a separate first-person clause or request about it.
- smcalflow/0014.csv#12 — A scheduling request with a separate participial starting/ending/duration clause modifying the event.
- smcalflow/0015.csv#31 — An add/schedule request followed by a verb-initial activity title. Exclude coordinator and infinitival complements of ordinary verbs.
- smcalflow/0017.csv#61 — A cancel/delete/move request followed by a verb-initial activity title.
- smcalflow/0018.csv#82 — The next/first event identified relative to another named activity with after.

A zero in the original-probe column with a positive total means the import supplies related grammatical examples only.
