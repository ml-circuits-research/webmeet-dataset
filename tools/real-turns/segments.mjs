// Cut the real-turn pool into the segments the library reads one at a time (sentences, list items, paragraphs, quoted
// passages: readerInput(text, {segments: true}) of soplang-nlu/lib/syntax.mjs, the same cut as lib/segmented-reader.mjs).
// The reader meets a real turn only through these segments, so the writer labels segments, not whole turns.
//   node tools/real-turns/segments.mjs [--out imported/_work/real-segments-v1/pool] [--rows 200] [--max-words 120]
// Input: syntax/train/general/real-turns-pending/<source>/*.csv.pending (n, text, source_id, group_id).
// Output: <out>/<source>/NNNN.csv (n, text, source_id, turn, segment), exact duplicates of a segment text kept once
// (first turn in packet order); fenced literals and segments of fewer than 2 words are left out; turns that already
// have a whole-turn label in imported/_work/real-turns-v2 are left out (their labels are projected separately).
import {readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync} from 'node:fs'
import {join, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {readerInput, wordsOf} = await import(join(nlu, 'lib/syntax.mjs'))
const {readCsv, writeCsv} = await import(join(nlu, 'tests/benchmark/syntax/lib.mjs'))
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i += 2) named[args[i].slice(2)] = args[i + 1]
const out = join(root, named.out ?? 'imported/_work/real-segments-v1/pool'), perFile = Number(named.rows ?? 200), maxWords = Number(named['max-words'] ?? 120)
const pool = join(root, 'syntax/train/general/real-turns-pending'), whole = join(root, 'imported/_work/real-turns-v2')
const seen = new Set(), stats = {}
for (const source of ['wildchat', 'oasst2', 'gsm8k']) {
  const s = stats[source] = {turns: 0, labelledWhole: 0, segments: 0, kept: 0, literal: 0, short: 0, long: 0, duplicate: 0}
  const rows = []
  for (const file of readdirSync(join(pool, source)).filter(f => f.endsWith('.csv.pending')).sort()) {
    const packet = file.replace('.csv.pending', ''), done = new Set()
    const circuits = join(whole, source, packet + '.circuits.jsonl')
    if (existsSync(circuits)) for (const line of readFileSync(circuits, 'utf8').split('\n').filter(Boolean)) done.add(JSON.parse(line).n)
    const [header, ...body] = readCsv(readFileSync(join(pool, source, file), 'utf8'))
    const col = name => header.indexOf(name)
    for (const r of body) {
      if (r.length < 2) continue
      const n = Number(r[col('n')]), text = r[col('text')]
      s.turns++
      if (done.has(n)) { s.labelledWhole++; continue }
      const {segments} = readerInput(text, {segments: true})
      const parts = segments.length ? segments : [{start: 0, body: 0, end: text.length, literal: false}]
      parts.forEach((p, k) => {
        s.segments++
        const content = text.slice(p.body, p.end).trim(), count = wordsOf(content).length
        if (p.literal) { s.literal++; return }
        if (count < 2) { s.short++; return }
        if (count > maxWords) { s.long++; return }
        if (seen.has(content)) { s.duplicate++; return }
        seen.add(content); s.kept++
        rows.push([content, r[col('source_id')], packet + '#' + n, k])
      })
    }
  }
  mkdirSync(join(out, source), {recursive: true})
  for (let i = 0, k = 1; i < rows.length; i += perFile, k++) {
    writeFileSync(join(out, source, String(k).padStart(4, '0') + '.csv'),
      writeCsv(['n', 'text', 'source_id', 'turn', 'segment'], rows.slice(i, i + perFile).map((r, j) => [j + 1, ...r])))
  }
}
writeFileSync(join(out, 'stats.json'), JSON.stringify(stats, null, 2) + '\n')
console.log(JSON.stringify(stats))
