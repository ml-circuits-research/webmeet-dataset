# gutenberg (long texts)

| Field | Value |
| --- | --- |
| Source | Project Gutenberg (public-domain books) |
| URL | https://www.gutenberg.org (files from the mirror https://gutenberg.pglaf.org); books listed below |
| Licence | Public domain in the USA. The books' headers: "This eBook is for the use of anyone anywhere in the United States and most other parts of the world at no cost and with almost no restrictions whatsoever"; the Project Gutenberg licence included with them: works "in the public domain in the United States". The Project Gutenberg headers and licence text were removed, so the trademark licence does not apply. |
| Citation | Project Gutenberg, https://www.gutenberg.org |
| Imported | 2026-11-29 |

1330 rows: 275 paragraphs and 18 documents (1055 paragraph rows; `documents.jsonl` keeps their order, with 32 paragraphs that are not rows (already in the dataset, repeated, or with a spelling the checker would change)). Words per row: median 29, 90th percentile 102, longest 689; 59,647 words in all. Kinds: story 1083, instructions 247.

What was taken: Paragraphs of 40-400 words of stories (`story`) and of instruction books (`instructions`), chapter headings, verse, indented lists and illustrations left out, and whole chapters as documents. A book is on one side only.

Books: The Wonderful Wizard of Oz (L. Frank Baum, 1900, eBook #55); The Secret Garden (Frances Hodgson Burnett, 1911, eBook #113); Peter Pan (J. M. Barrie, 1911, eBook #16); Anne of Green Gables (L. M. Montgomery, 1908, eBook #45); The Adventures of Sherlock Holmes (Arthur Conan Doyle, 1892, eBook #1661); The Velveteen Rabbit (Margery Williams, 1922, eBook #11757); Just So Stories (Rudyard Kipling, 1902, eBook #2781); The Jungle Book (Rudyard Kipling, 1894, eBook #236); Etiquette in Society, in Business, in Politics and at Home (Emily Post, 1922, eBook #14314); The Art of Public Speaking (Dale Carnegie and J. Berg Esenwein, 1915, eBook #16317); Grimms' Fairy Tales (Jacob and Wilhelm Grimm (English translation), 1812, eBook #2591); The Yellow Wallpaper (Charlotte Perkins Gilman, 1892, eBook #1952); The Adventures of Tom Sawyer (Mark Twain, 1876, eBook #74); Treasure Island (Robert Louis Stevenson, 1883, eBook #120).

Every text is new to the dataset (also up to case, spaces and punctuation), and a text the symbolic-spell checker would change is left out (spelling is a separate step). Chosen by `tools/long-texts/select.mjs` from the candidates of `tools/long-texts/extract.py`; see `../README.md`.
