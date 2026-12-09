# Gold set: turns for the owner's review

The goals Claude was unsure about, and a seeded random 10% of the turns (seed `semantic-goal-gold-2026-12-08-review`). The circuits are in `rows.csv` (columns goal1 … goalN, `variants`, `decided_by`; this list is its column `owner_review`).

| Turn | Why |
| --- | --- |
| gold-003 | unsure: goal1: garbled input; "AI" read as artificial insemination of a cow (time asked for it), not an agent; the spec cannot settle the reading |
| gold-012 | random 10% |
| gold-013 | random 10% |
| gold-020 | unsure: goal1: garbled words ('do ot titm mt phoyo'): read as 'to edit my photo'; the verb is a guess |
| gold-021 | unsure: goal2: three describing words as a rule for the writer: be + property used, the spec has no form for several descriptions in one constraint |
| gold-022 | random 10% |
| gold-030 | random 10% |
| gold-033 | random 10% |
| gold-036 | random 10% |
| gold-040 | random 10% |
| gold-046 | random 10% |
| gold-056 | random 10% |
| gold-059 | unsure: goal5: the examples 'like WhatsApp, Google' have no settled role; written as alternatives under property / random 10% |
| gold-062 | unsure: goal1: the list of payment amounts (1,2,3,4,5,6,5,4,3,2,1) has no form in the spec; kept only as quantity=11; goal3: the list of payment amounts has no form in the spec; kept only as quantity=12 |
| gold-078 | unsure: goal5: 'more muscular and tall': two descriptions split as two goals (case 15 by analogy); 'more' read as covering both |
| gold-079 | unsure: goal1: the scenario after the date (events and the post's 'What's happening') is the material of the requested conversation: kept as one attachment; expanding it into wires is the other reading |
| gold-082 | unsure: goal2: 'being *self* in this sense': read as the condition of feeling good; the spec has no settled form for a gerund of being |
| gold-101 | random 10% |
| gold-112 | random 10% |
| gold-117 | random 10% |
| gold-122 | random 10% |
| gold-123 | unsure: goal3: what 'it' is (the confirmation to be written, or the payslip) is not settled; written as an unresolved thing |
| gold-129 | random 10% |
| gold-137 | random 10% |
| gold-138 | random 10% |
| gold-152 | unsure: goal2: input in Persian: settled case 9 asks for Persian base forms as values; the circuit uses English words |
| gold-154 | unsure: goal7: the input breaks off after 'past' ('am I past ...'); what the user is past is not said |
| gold-155 | random 10% |
| gold-158 | unsure: goal5: decimal numbers (12.48, 0.192) have no form in the schema: quantity takes whole numbers only; written as name values; goal6: decimal numbers written as name values (no schema form); goal7: decimal numbers written as name values (no schema form); goal9: decimal numbers written as name values (no schema form); goal10: decimal numbers written as name values (no schema form); goal11: decimal numbers written as name values (no schema form); goal12: decimal numbers written as name values (no schema form); goal13: decimal numbers written as name values (no schema form); goal16: decimal numbers written as name values (no schema form); goal17: decimal numbers written as name values (no schema form); goal20: decimal numbers written as name values (no schema form) |
| gold-163 | random 10% |
| gold-168 | unsure: goal1: request in Chinese: values are Chinese words chosen by Claude (settled case 9); the English abstract is the attachment; goal2: request in Chinese: values are Chinese words chosen by Claude (settled case 9) |
| gold-170 | unsure: goal1: Roman Urdu input (settled case 9: values in base forms of that language); the lemmas and the split into goals need a reader of Urdu; goal2: Roman Urdu input (settled case 9: values in base forms of that language); the lemmas and the split into goals need a reader of Urdu; goal3: Roman Urdu input (settled case 9: values in base forms of that language); the lemmas and the split into goals need a reader of Urdu; goal4: Roman Urdu input (settled case 9: values in base forms of that language); the lemmas and the split into goals need a reader of Urdu |
| gold-171 | unsure: goal3: the definitions and the rule list are kept as one attachment of rules; settled case 8 could also be read as one constraint goal per rule |
| gold-192 | unsure: goal1: the story task's given links to its ~20 rules and story facts are left out (circuit size); the spec asks for them |
| gold-199 | unsure: goal3: the definitions and the rule list are kept as one attachment of rules; settled case 8 could also be read as one constraint goal per rule |
| gold-200 | random 10% |
| gold-203 | unsure: goal9: the input breaks off after 'after checking the dehkhoda dictionary'; what the check found is not said |
| gold-204 | unsure: goal5: verbless style fragments ("Dramatic shadows, smoke in the background, ...") read as constraints on the thumbnail; the spec has no settled case for them; goal6: verbless style fragment read as a constraint; goal7: verbless style fragment read as a constraint; goal8: verbless style fragment read as a constraint; goal9: verbless style fragment read as a constraint on the thumbnail; goal10: verbless style fragment read as a constraint on the thumbnail; goal11: verbless style fragment read as a constraint; goal12: verbless style fragment read as a constraint; goal13: verbless style fragment read as a constraint on the thumbnail |
| gold-208 | unsure: goal14: 'can add extra depth' read as a suggestion, a constraint would also fit / random 10% |
| gold-212 | random 10% |
| gold-220 | unsure: goal1: a user-written hypothetical law with no request: read as hypothetical statements; reading it as one attachment (case 8) is the alternative |
| gold-231 | unsure: goal2: 'achieve or execute': two verbs of one question; the form has no way to keep both heads in one goal (written as achieve, execute as variant) |
| gold-233 | random 10% |
| gold-238 | random 10% |
| gold-239 | random 10% |
| gold-245 | unsure: goal6: whether the user asks the assistant to read the PDF and make the sheet, or asks for an AI tool that can |
| gold-249 | random 10% |
| gold-252 | unsure: goal2: interview-answer editing as in the context turn: user states what they did, to be added to the section; the request verb is not said |
| gold-255 | random 10% |
| gold-257 | unsure: goal1: 'most green vegetables': the quantity values have no 'most' (spec gap); written several, R1's most=green is wrong (not a superlative) |
| gold-258 | random 10% |
| gold-264 | random 10% |
| gold-267 | random 10% |
| gold-268 | unsure: goal1: two bare "if" clauses repeating the context; read as hypothetical statements, the implied question (what would happen) is not written; goal2: see goal 1 |
| gold-274 | unsure: goal1: 'I need to describe' after 'Can you help add more to this story?': read as a request for help (task, need as desire in given); by the agent test of the spec it would be a desire only |
| gold-278 | unsure: goal1: 'would be' of a supposed case: written mood=hypothetical; the spec gives mood only for suppose/imagine |
| gold-287 | unsure: goal1: "fairly new": "fairly" has no degree value in the spec (high, low, excess, enough) |
