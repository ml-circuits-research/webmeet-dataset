# nvbench (held out)

| Field | Value |
| --- | --- |
| Source | nvBench (Tsinghua Database Group) |
| URL | https://github.com/TsinghuaDatabaseGroup/nvBench (`NVBench.json`, field `nl_queries`) |
| Licence | MIT. README: "nvBench is available under the [MIT license](https://opensource.org/licenses/MIT)." |
| Citation | Luo et al., 'Synthesizing Natural Language to Visualization (NL2VIS) Benchmarks from NL2SQL Benchmarks', SIGMOD 2021 |
| Imported | 2026-11-29, held out (never trained on) |

What was taken: 1,000 chart requests, at most one phrasing per chart, sampled evenly across the chart types (bar,
pie, line, scatter, stacked bar, grouped line, grouped scatter). The phrasings are synthesized from Spider questions,
not typed by users, and many read awkwardly ("Give me a histogram for what is the code of each role ..."). Left out:
- messages that do not stand alone;
- duplicates and messages already in the dataset;
- messages the spell checker would change (see `../README.md`).

The rest of nvBench is not imported.
