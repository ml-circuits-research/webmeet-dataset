# real-word-variants: webmeet messages with a real-word typo

| Field | Value |
| --- | --- |
| Source | real webmeet messages (this dataset), kept as they were typed |
| Licence | the licence of this dataset |
| Added | 2026-11-28, with `node tools/import-general.mjs real-word-variants <file> --source webmeet-real-word-variant` |
| Rows | 167 |

Each message holds a real-word typo: the wrong word exists in English, but in context it is clearly a slip ("ad a decision diamond" for "add", "join the tow flows" for "two", "a black decision ox" for "box"). The list is `tools/spelling/2026-11-28-real-word.jsonl`.

On 2026-11-28 the owner decided:

- in `semantic/` and in the mirrored files of `syntax/train/`, the message is replaced by its corrected text (or deleted, when the corrected text is already another message);
- the odd sentence is kept here, in the syntactic layer only, on purpose. The syntactic formalizers should learn to give plausible wires to odd sentences.

Judging stays tolerant: the only criterion is that the wires are plausible for the sentence as written.

Misspellings of words that do not exist were corrected first, as everywhere in the dataset. In 41 messages the real-word typo came with such a misspelling ("so hte tw liens differ" is kept here as "so the two liens differ"). Only the real-word typo is kept.

Left out: 4 messages where "to x" and "to y" mean the end point of an arrow ("set the to x of all the arrows to 40"). They are not typos, so they stay unchanged in `semantic/`.

The sop column is empty until a formalizer and a judge fill it.
