// Writes syntax/train/general/real-text-qa/: real-text rows whose circuits the question-answer formaliser wrote
// (soplang-nlu strategies/qa-formaliser, one engine per text, no judge), segments over 20 words cut first and joined.
//   node tools/real-prose/export.mjs <final.jsonl>...
// <final.jsonl>: soplang-nlu strategies/cutter/join-rows.mjs outputs. A line names its origin: `source` (wildchat,
// oasst2, gsm8k, ... ) and either `file`+`n` (a left-out segment of imported/_work/real-segments-v1/pool) or the
// fields of tools/real-prose/pieces.mjs (source_id, kind, segment, licence).
// Rows: <source>/NNNN.csv (text, sop, source, accepted_by, checks), 100 a file, the segment rows; and
// <source>/pieces/NNNN.csv, the clause pieces of the cut segments with their own circuits (the same columns).
// `source` names the writer: qa-formaliser:<engine>[+<engine>] (whole) or cut-then-read:<engines> (cut and joined).
// `accepted_by` is `schema-valid`: the circuit passes validateSyntax; no judge read it. `checks` lists what a stricter
// pipeline would have doubted (empty when nothing): assembler problems, code-check flags, join problems.
// sources.jsonl: one line per row (row, sha256 of the text, source, upstream id, turn, segment, kind, licence).
import {createHash} from 'node:crypto'
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {readCsv} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const {validateSyntax} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
// the `links` column (semantic role of each linking word): from soplang-nlu strategies/links-column answers, or the
// cell an earlier export wrote when it still fits the circuit (tools/links-column/apply.mjs does the other folders)
const {linksCell, loadAnswers, ANSWERS_FILE} = await import(pathToFileURL(join(nlu, 'strategies/links-column/core.mjs')))
const out = process.env.REAL_TEXT_QA_OUT ?? join(root, 'syntax/train/general/real-text-qa'), pool = join(root, 'imported/_work/real-segments-v1/pool')
const linkAnswers = loadAnswers(existsSync(ANSWERS_FILE) ? readFileSync(ANSWERS_FILE, 'utf8').split('\n') : [])
// further variants (sop2, source2, accepted_by2, sop3, ...) that other tools added to a row (export-units.mjs): kept while
// the row's text and circuit stay the same
const VARIANT_CELLS = ['sop2', 'source2', 'accepted_by2', 'sop3', 'source3', 'accepted_by3'], earlierVariants = new Map()
const earlierLinks = new Map()   // text + "\0" + sop -> links cell of the current files, read before they are removed
const readEarlier = d => { for (const f of existsSync(d) ? readdirSync(d) : []) { const p = join(d, f)
  if (f.endsWith('.csv')) { const [h, ...b] = readCsv(readFileSync(p, 'utf8')); const li = h.indexOf('links'), vi = VARIANT_CELLS.map(c => h.indexOf(c))
    for (const r of b) { if (li >= 0 && r[li]) earlierLinks.set(r[0] + '\0' + r[1], r[li]); if (vi[0] >= 0 && r[vi[0]]) earlierVariants.set(r[0] + '\0' + r[1], vi.map(i => r[i] ?? '')) } }
  else if (statSync(p).isDirectory()) readEarlier(p) } }
readEarlier(out)
const linksOfRow = (text, sop) => linksCell(text, sop, linkAnswers, earlierLinks.get(text + '\0' + sop) ?? '').cell
const jsonl = f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
const csvCell = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
const LICENCE = {gsm8k: ['MIT', 'https://opensource.org/license/mit'], oasst2: ['Apache-2.0', 'https://www.apache.org/licenses/LICENSE-2.0'],
  wildchat: ['ODC-BY-1.0', 'https://opendatacommons.org/licenses/by/1-0/']}
const poolMeta = new Map()
const meta = (source, file, n) => {
  const k = source + '/' + file
  if (!poolMeta.has(k)) { const [h, ...b] = readCsv(readFileSync(join(pool, source, file.replace('.jsonl', '.csv')), 'utf8')); poolMeta.set(k, new Map(b.filter(r => r.length > 1).map(r => [Number(r[0]), Object.fromEntries(h.map((x, i) => [x, r[i]]))]))) }
  return poolMeta.get(k).get(n)
}
const writer = l => (l.pieces ? 'cut-then-read:' : 'qa-formaliser:') + l.engines.join('+')
const bySource = new Map(), seen = new Set(), stats = {rows: 0, pieces: 0, invalid: 0, repeated: 0}
const add = (source, kind, row) => { const s = bySource.get(source) ?? bySource.set(source, {segments: [], pieces: []}).get(source); s[kind].push(row) }
for (const f of process.argv.slice(2)) for (const l of jsonl(f)) {
  if (!l.valid || !l.sop) { stats.invalid++; continue }
  if (seen.has(l.text)) { stats.repeated++; continue }
  seen.add(l.text)
  const m = l.file ? meta(l.source, l.file, l.n) : null
  const prov = m ? {source_id: m.source_id, turn: m.turn, segment: Number(m.segment), origin: 'real-segments left out (' + l.why + ')'}
    : {source_id: l.source_id, kind: l.kind, segment: l.segment, origin: 'new real-text piece'}
  const licence = LICENCE[l.source] ?? [l.licence, l.licence_url]
  add(l.source, 'segments', {text: l.text, sop: l.sop, source: writer(l), checks: l.checks.join('; '), prov, licence, words: l.words})
  stats.rows++
  for (const p of l.pieces ?? []) {
    if (!p.text || !p.sop || seen.has(p.text) || !validateSyntax(p.text, p.sop).valid) continue
    seen.add(p.text)
    add(l.source, 'pieces', {text: p.text, sop: p.sop, source: 'qa-formaliser:' + p.engine, checks: '', prov: {...prov, piece_of: createHash('sha256').update(l.text).digest('hex'), piece_kind: p.kind}, licence})
    stats.pieces++
  }
}
for (const d of existsSync(out) ? readdirSync(out) : []) if (!/\.md$/u.test(d)) rmSync(join(out, d), {recursive: true, force: true})
mkdirSync(out, {recursive: true})
const sourceLines = [], counts = {}
for (const [source, {segments, pieces}] of [...bySource.entries()].sort()) {
  for (const [kind, list] of [['segments', segments], ['pieces', pieces]]) {
    const dir = kind === 'segments' ? join(out, source) : join(out, source, 'pieces')
    mkdirSync(dir, {recursive: true})
    for (let i = 0, k = 1; i < list.length; i += 100, k++) {
      const file = String(k).padStart(4, '0') + '.csv', rel = (kind === 'segments' ? source : source + '/pieces') + '/' + file
      const part = list.slice(i, i + 100)
      const several = part.some(r => earlierVariants.has(r.text + '\0' + r.sop)), more = r => several ? earlierVariants.get(r.text + '\0' + r.sop) ?? VARIANT_CELLS.map(() => '') : []
      writeFileSync(join(dir, file), [['text,sop,source,accepted_by', ...several ? VARIANT_CELLS : [], 'links,checks'].join(','), ...part.map(r => [r.text, r.sop, r.source, 'schema-valid', ...more(r), linksOfRow(r.text, r.sop), r.checks].map(csvCell).join(','))].join('\n') + '\n')
      part.forEach((r, j) => sourceLines.push(JSON.stringify({row: rel + '#' + (j + 1), sha256: createHash('sha256').update(r.text).digest('hex'), source, ...r.prov, licence: r.licence[0], licence_url: r.licence[1]})))
    }
    ;(counts[source] ??= {})[kind] = list.length
  }
  // licence files of the source
  const g = join(root, 'syntax/train/general'), lic = join(g, 'real-segments/qa-pipeline/licences')
  for (const f of ['LICENSE', 'ATTRIBUTION.md']) if (existsSync(join(g, 'real-segments', source, f))) copyFileSync(join(g, 'real-segments', source, f), join(out, source, f))
  for (const f of existsSync(lic) ? readdirSync(lic).filter(f => f.startsWith(source + '-')) : []) copyFileSync(join(lic, f), join(out, source, f))
  if (existsSync(join(g, 'long-texts', source, 'SOURCE.md'))) copyFileSync(join(g, 'long-texts', source, 'SOURCE.md'), join(out, source, 'SOURCE.md'))
}
writeFileSync(join(out, 'sources.jsonl'), sourceLines.join('\n') + '\n')
// README: fixed text (README.head.md, kept in this folder of tools) and the count tables of this export
const words = t => t.split(/\s+/u).filter(Boolean).length, B = n => n <= 10 ? '1-10' : n <= 20 ? '11-20' : n <= 40 ? '21-40' : '41+'
const lenTable = (title, list) => { const c = {'1-10': 0, '11-20': 0, '21-40': 0, '41+': 0}; for (const r of list) c[B(words(r.text))]++; return `| ${title} | ${list.length.toLocaleString('en')} | ${Object.values(c).map(x => x.toLocaleString('en')).join(' | ')} |` }
const all = [...bySource.values()]
const writers = {}
for (const {segments} of all) for (const r of segments) writers[r.source] = (writers[r.source] ?? 0) + 1
const withChecks = all.flatMap(x => x.segments).filter(r => r.checks).length
const readme = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'README.head.md'), 'utf8') + `
## Counts (export of ${new Date().toISOString().slice(0, 10)})

| Rows | All | 1-10 words | 11-20 | 21-40 | 41+ |
| --- | ---: | ---: | ---: | ---: | ---: |
${[...bySource.entries()].sort().flatMap(([s, x]) => [lenTable(s + ', segments', x.segments), lenTable(s + ', pieces', x.pieces)]).join('\n')}
${lenTable('all segments', all.flatMap(x => x.segments))}
${lenTable('all pieces', all.flatMap(x => x.pieces))}

| Writer of the segment rows (\`source\`) | Rows |
| --- | ---: |
${Object.entries(writers).sort((a, b) => b[1] - a[1]).map(([w, n]) => `| ${w} | ${n.toLocaleString('en')} |`).join('\n')}

Segment rows with a non-empty \`checks\`: ${withChecks.toLocaleString('en')} of ${all.flatMap(x => x.segments).length.toLocaleString('en')}.
`
writeFileSync(join(out, 'README.md'), readme)
console.log(JSON.stringify({...stats, counts}, null, 1))
