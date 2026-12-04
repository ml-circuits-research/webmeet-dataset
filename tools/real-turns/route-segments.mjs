// Compare the readers' circuits on the real segments, prepare judge packets and export training labels.
//   node tools/real-turns/route-segments.mjs stats
//   node tools/real-turns/route-segments.mjs sample [--per 100] [--seed real-segments-calibration-1]
//   node tools/real-turns/route-segments.mjs packets --stage spacy|rvss [--max 9000] [--sources wildchat,oasst2,gsm8k]
//       [--min-words 15 --max-words 40 --longest-first yes|count]
//   node tools/real-turns/route-segments.mjs write-list [--max 6000] [--min-words 15 --max-words 40] [--sources wildchat,oasst2,gsm8k]
//   node tools/real-turns/route-segments.mjs export
// Input: imported/_work/real-segments-v1/read/<reader>/<source>/NNNN.jsonl (read-segments.mjs), readers spacy and rvss.
// Classes of a segment: agree (both readers wrote a valid circuit with the same core, the form the benchmark
// compares), differ (both valid, different cores), one (only one reader wrote a valid circuit), none.
// stats prints the classes per source (JSON on stdout).
// sample draws --per segments of every source and class by a seeded hash and writes judge packets (n, text, sop) under
// imported/_work/real-segments-v1/calibration/<class>-<reader>/<source>/ for tools/real-turns/judge-labels.sh: the
// acceptance rate of each class decides which class can be labelled without a judge and which reader's circuit is
// judged first in the others. It refuses to run when calibration packets exist: a new draw would pick other
// segments and break the verdict files (they are the dev set of soplang-nlu eval-results/2026-12-04-real-segments-dev).
// packets writes judge packets imported/_work/real-segments-v1/judge/<stage>/<source>/NNNN.circuits.jsonl, one per
// pool file, n = the row of the pool file: stage spacy holds spaCy's circuit of every differ and one segment; stage
// rvss holds rVSS's circuit of the differ and one segments whose spaCy circuit the judge rejected or that have none.
// Segments of the dev set, evaluation texts and texts already in syntactic/ are left out. A packet only grows (rows
// are appended), so its verdicts stay valid; --max caps the circuits of the stage (pool files are taken in an order
// that interleaves the sources by their size). Judge them with: sh tools/real-turns/judge-labels.sh 4 <judge/stage>.
// export writes syntactic/general/real-segments/<source>/NNNN.csv (100 rows a file) with sources.jsonl, README.md and
// the licence files; see that README. A re-run keeps the rows already exported in their order (filling a second
// circuit when a new verdict accepts one) and appends the new rows.
import {createHash} from 'node:crypto'
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, appendFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {coreOf, validateSyntax} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
const {readCsv} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const [action, ...args] = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i += 2) named[args[i].slice(2)] = args[i + 1]
const work = join(root, 'imported/_work/real-segments-v1'), read = join(work, 'read')
const devDir = join(nlu, 'eval-results/2026-12-04-real-segments-dev')
const sources = ['gsm8k', 'oasst2', 'wildchat']
const lines = file => existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []
const csvRows = file => { const [header, ...body] = readCsv(readFileSync(file, 'utf8')); return body.filter(r => r.length > 1).map(r => Object.fromEntries(header.map((h, k) => [h, r[k] ?? '']))) }
const core = (text, sop) => sop && validateSyntax(text, sop).valid ? coreOf(text, sop) : null
const rows = []
for (const source of sources) {
  const dir = join(read, 'spacy', source)
  for (const file of existsSync(dir) ? readdirSync(dir).sort() : []) {
    const other = join(read, 'rvss', source, file)
    if (!existsSync(other)) continue
    const rvss = new Map(lines(other).map(r => [r.n, r]))
    for (const s of lines(join(dir, file))) {
      const r = rvss.get(s.n)
      if (!r || r.text !== s.text) continue
      const a = core(s.text, s.sop), b = core(s.text, r.sop)
      rows.push({source, file, n: s.n, text: s.text, spacy: a ? s.sop : null, rvss: b ? r.sop : null, spacyCore: a, rvssCore: b,
        kind: a && b ? (a === b ? 'agree' : 'differ') : a || b ? 'one' : 'none'})
    }
  }
}
const count = {}
for (const r of rows) { const c = (count[r.source] ??= {segments: 0, agree: 0, differ: 0, one: 0, none: 0}); c.segments++; c[r.kind]++ }
if (action === 'stats' || action === 'sample') console.log(JSON.stringify(count, null, 1))

if (action === 'sample') {
  const existing = existsSync(join(work, 'calibration')) && readdirSync(join(work, 'calibration'), {recursive: true}).filter(f => String(f).endsWith('.circuits.jsonl'))
  if (existing?.length) { console.error(`Refused: ${existing.length} calibration packets exist under ${join(work, 'calibration')}. A new draw picks other segments and breaks their verdicts.`); process.exit(1) }
  const per = Number(named.per ?? 100), seed = named.seed ?? 'real-segments-calibration-1'
  const rank = r => createHash('sha256').update(seed + '\0' + r.text).digest('hex')
  for (const source of Object.keys(count)) for (const kind of ['agree', 'differ', 'one']) {
    const drawn = rows.filter(r => r.source === source && r.kind === kind).sort((a, b) => rank(a).localeCompare(rank(b))).slice(0, per)
    for (const reader of kind === 'agree' ? ['spacy'] : ['spacy', 'rvss']) {
      const packet = drawn.filter(r => r[reader]).map((r, i) => JSON.stringify({n: i + 1, text: r.text, sop: r[reader]}))
      if (!packet.length) continue
      const dir = join(work, 'calibration', kind + '-' + reader, source)
      mkdirSync(dir, {recursive: true})
      writeFileSync(join(dir, '0001.circuits.jsonl'), packet.join('\n') + '\n')
    }
  }
}

// ---- what packets and export share: verdicts, the texts to leave out
// Every verdict of the judge on a circuit, keyed by text and core (the same core is the same reading for the
// benchmark, whichever reader wrote it). Read from the calibration packets and the judge stages.
function verdictsOf() {
  const out = new Map(), stageOf = new Map()
  for (const top of ['calibration', 'judge']) {
    const dir = join(work, top)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir, {recursive: true}).map(String).filter(f => f.endsWith('.circuits.jsonl')).sort()) {
      const base = join(dir, f.replace(/\.circuits\.jsonl$/u, '')), byN = new Map(lines(base + '.circuits.jsonl').map(r => [r.n, r]))
      for (const v of lines(base + '.verdicts.jsonl')) {
        const r = byN.get(v.n), c = r && core(r.text, r.sop)
        if (!c) continue
        const key = r.text + '\0' + c
        if (!out.has(key)) { out.set(key, v.grade); stageOf.set(key, top + '/' + f.split('/')[0]) }
      }
    }
  }
  return {grade: out, stageOf}
}
const accepting = grade => ['L8', 'L9', 'L10'].includes(grade)
// Normalised forms of the evaluation texts, as the v11 export checked them (squash: lower case, spaces collapsed;
// every document text also by sentence and line), and the looser form of tools/layers.mjs (NFKC letters and digits).
const squash = text => String(text).toLowerCase().replace(/\s+/gu, ' ').trim()
const loose = text => String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
function heldOut() {
  const held = new Set(), add = text => { held.add(squash(text)); const l = loose(text); if (l) held.add('\0' + l) }
  const addText = value => { add(value); for (const s of value.split(/(?<=[.!?])\s+|\n+/u)) if (s.trim()) add(s) }
  const addDocument = v => {
    if (!v || typeof v !== 'object') return
    for (const [key, value] of Object.entries(v)) { if (key === 'text' && typeof value === 'string') addText(value); else addDocument(value) }
  }
  const walk = dir => existsSync(dir) ? readdirSync(dir, {recursive: true}).map(String).map(f => join(dir, f)) : []
  const json = file => {
    const content = file.endsWith('.gz') ? gunzipSync(readFileSync(file)).toString('utf8') : readFileSync(file, 'utf8')
    if (/\.jsonl(\.gz)?$/u.test(file)) for (const l of content.split('\n')) { if (l.trim()) addDocument(JSON.parse(l)) } else addDocument(JSON.parse(content))
  }
  const files = {nlu: 0, evaluation: 0}
  for (const file of walk(join(root, 'nlu'))) {
    if (file.endsWith('.csv')) { const [header, ...body] = readCsv(readFileSync(file, 'utf8')); for (const r of body) if (r[0]) addText(r[0]); files.nlu++ }
    else if (file.endsWith('.jsonl')) { json(file); files.nlu++ }
  }
  const e1 = join(nlu, '.local-data/brainvss/e1')
  for (const file of [...walk(join(nlu, 'eval-results/2026-12-04-official-2')), ...walk(join(nlu, 'eval-results/2026-12-03-public-prompts')),
    join(e1, 'v11/dev.inputs.jsonl'), join(e1, 'v11/fresh-f.inputs.jsonl'), join(e1, 'snap-f634bbd/eval-results/2026-11-28-syntax-benchmark-fresh-f/sample.json.gz')]) {
    if (!/\.(json|jsonl)(\.gz)?$/u.test(file)) continue
    if (!existsSync(file)) throw Error('Missing evaluation input: ' + file)
    json(file); files.evaluation++
  }
  return {has: text => held.has(squash(text)) || held.has('\0' + loose(text)), files}
}
const devTexts = () => new Set(csvRows(join(devDir, 'segments.csv')).map(r => squash(r.text)))
// Texts already labelled in syntactic/ (outside this export): tools/layers.mjs keeps every text of syntactic/ unique.
const out = join(root, 'syntactic/general/real-segments')
function labelledElsewhere() {
  const seen = new Set(), dir = join(root, 'syntactic')
  for (const f of readdirSync(dir, {recursive: true}).map(String).filter(f => f.endsWith('.csv') && !f.startsWith('general/real-segments/')))
    for (const r of readCsv(readFileSync(join(dir, f), 'utf8')).slice(1)) if (r[0]) seen.add(r[0])
  return seen
}
// The segments that may be judged or exported, first occurrence of each text, with the reason of every one left out.
function eligible() {
  const held = heldOut(), dev = devTexts(), elsewhere = labelledElsewhere(), seen = new Set(), left = {dev: 0, evaluation: 0, labelled: 0, duplicate: 0, none: 0}
  const keep = rows.filter(r => {
    const why = r.kind === 'none' ? 'none' : dev.has(squash(r.text)) ? 'dev' : held.has(r.text) ? 'evaluation' : elsewhere.has(r.text) ? 'labelled' : seen.has(r.text) ? 'duplicate' : null
    seen.add(r.text)
    if (why) left[why]++
    return !why
  })
  return {keep, left, files: held.files}
}
// Pool files in an order that interleaves the sources by their size (file k of m at position (k + 0.5) / m).
// --sources wildchat,oasst2,gsm8k takes the sources one after the other in that order (the first one first).
const priority = named.sources ? named.sources.split(',') : null, rankOf = source => priority ? (priority.includes(source) ? priority.indexOf(source) : priority.length) : 0
const fileOrder = list => {
  const files = {}
  for (const r of list) (files[r.source] ??= new Set()).add(r.file)
  return Object.entries(files).flatMap(([source, set]) => [...set].sort().map((file, k, all) => ({key: source + '/' + file, pos: (k + 0.5) / all.length, source})))
    .sort((a, b) => rankOf(a.source) - rankOf(b.source) || a.pos - b.pos || a.source.localeCompare(b.source)).map(f => f.key)
}

if (action === 'packets') {
  const stage = named.stage, max = Number(named.max ?? Infinity)
  if (!['spacy', 'rvss'].includes(stage)) throw Error('Expected --stage spacy or rvss')
  const {grade} = verdictsOf(), {keep, left} = eligible()
  const wanted = keep.filter(r => r.kind !== 'agree' && (stage === 'spacy' ? r.spacy && !grade.has(r.text + '\0' + r.spacyCore)
    : r.rvss && !grade.has(r.text + '\0' + r.rvssCore) && (!r.spacy || (grade.has(r.text + '\0' + r.spacyCore) && !accepting(grade.get(r.text + '\0' + r.spacyCore))))))
  // --min-words / --max-words keep segments of that many words (split at spaces); --longest-first fills the cap with
  // the longest segments first (by --sources order, then length) instead of whole pool files.
  const words = text => text.split(/\s+/u).filter(Boolean).length
  let wantedNow = wanted.filter(r => words(r.text) >= Number(named['min-words'] ?? 0) && words(r.text) <= Number(named['max-words'] ?? Infinity))
  if (named['longest-first']) {
    wantedNow = wantedNow.sort((a, b) => rankOf(a.source) - rankOf(b.source) || words(b.text) - words(a.text))
    const lengths = {}
    for (const r of wantedNow) { const k = r.source + ' ' + (words(r.text) <= 20 ? '15-20' : words(r.text) <= 30 ? '21-30' : '31-40'); lengths[k] = (lengths[k] ?? 0) + 1 }
    console.log(JSON.stringify({notJudgedYet: wantedNow.length, byLength: lengths}))
    if (named['longest-first'] === 'count') process.exit(0)
    wantedNow = wantedNow.slice(0, Math.max(0, max))
  }
  const capped = Boolean(named['longest-first'])
  const bySource = new Map()
  for (const r of wantedNow) { const k = r.source + '/' + r.file; if (!bySource.has(k)) bySource.set(k, []); bySource.get(k).push(r) }
  const dir = join(work, 'judge', stage)
  let total = 0, added = 0, waiting = 0
  mkdirSync(dir, {recursive: true})
  for (const f of readdirSync(dir, {recursive: true}).map(String).filter(f => f.endsWith('.circuits.jsonl'))) total += lines(join(dir, f)).length
  for (const k of fileOrder(keep.filter(r => r.kind !== 'agree'))) {
    const [source, file] = k.split('/'), target = join(dir, source, file.replace('.jsonl', '.circuits.jsonl'))
    const have = new Set(lines(target).map(r => r.n)), more = (bySource.get(k) ?? []).filter(r => !have.has(r.n))
    if (!more.length) continue
    if (!capped && !have.size && total >= max) { waiting += more.length; continue }
    mkdirSync(dirname(target), {recursive: true})
    appendFileSync(target, more.map(r => JSON.stringify({n: r.n, text: r.text, sop: r[stage]})).join('\n') + '\n')
    total += more.length; added += more.length
  }
  console.log(JSON.stringify({stage, added, inPackets: total, waitingForAPacket: capped ? wanted.length - added : waiting, leftOut: left}))
}

// write-list: the segments with no accepted circuit (differ and one, judged and rejected or not judged yet), for Codex
// to write a circuit (tools/real-turns/write-segments.sh) and a Codex judge call to grade it. Taken longest first within
// --min-words..--max-words, by --sources order, up to --max in all (texts listed before count). Files
// imported/_work/real-segments-v1/write/<source>/NNNN.csv (n, text; 300 rows a file); the list only grows.
const writeDir = join(work, 'write')
const writtenTexts = () => existsSync(writeDir) ? readdirSync(writeDir, {recursive: true}).map(String).filter(f => /\d{4}\.csv$/u.test(f)).flatMap(f => csvRows(join(writeDir, f)).map(r => r.text)) : []
if (action === 'write-list') {
  const {grade} = verdictsOf(), {keep} = eligible(), have = new Set(writtenTexts()), max = Number(named.max ?? 6000)
  const words = text => text.split(/\s+/u).filter(Boolean).length
  const accepted = (text, c) => c && accepting(grade.get(text + '\0' + c))
  const open = keep.filter(r => r.kind !== 'agree' && !accepted(r.text, r.spacyCore) && !accepted(r.text, r.rvssCore) && !have.has(r.text)
    && words(r.text) >= Number(named['min-words'] ?? 0) && words(r.text) <= Number(named['max-words'] ?? Infinity))
    .sort((a, b) => rankOf(a.source) - rankOf(b.source) || words(b.text) - words(a.text))
  const take = open.slice(0, Math.max(0, max - have.size)), added = {}
  for (const source of sources) {
    const mine = take.filter(r => r.source === source)
    if (!mine.length) continue
    mkdirSync(join(writeDir, source), {recursive: true})
    let k = readdirSync(join(writeDir, source)).filter(f => /^\d{4}\.csv$/u.test(f)).length
    const csvCell = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
    for (let at = 0; at < mine.length; at += 300) writeFileSync(join(writeDir, source, String(++k).padStart(4, '0') + '.csv'), 'n,text\n' + mine.slice(at, at + 300).map((r, i) => (i + 1) + ',' + csvCell(r.text)).join('\n') + '\n')
    added[source] = mine.length
  }
  console.log(JSON.stringify({open: open.length, alreadyListed: have.size, added}))
}

// Circuits Codex wrote (write/<source>/NNNN.circuits.jsonl) with the Codex judge's verdicts beside them, by text.
function writtenOf() {
  const out = new Map(), stats = {}
  if (!existsSync(writeDir)) return {out, stats}
  for (const f of readdirSync(writeDir, {recursive: true}).map(String).filter(f => f.endsWith('.circuits.jsonl')).sort()) {
    const base = join(writeDir, f.replace(/\.circuits\.jsonl$/u, '')), byN = new Map(lines(base + '.circuits.jsonl').map(r => [r.n, r]))
    const st = (stats[f.split('/')[0]] ??= {written: 0, judged: 0, accepted: 0}); st.written += byN.size
    for (const v of lines(base + '.verdicts.jsonl')) {
      const r = byN.get(v.n)
      if (!r || !core(r.text, r.sop)) continue
      st.judged++; if (accepting(v.grade)) st.accepted++
      if (!out.has(r.text)) out.set(r.text, {sop: r.sop, accepted: accepting(v.grade)})
    }
  }
  return {out, stats}
}

if (action === 'export') {
  const {grade, stageOf} = verdictsOf(), {keep, left, files: heldFiles} = eligible(), {out: written, stats: writtenStats} = writtenOf()
  const g = (text, c) => grade.get(text + '\0' + c)
  const labelled = new Map(), dropped = {agreeRejected: 0, notAccepted: 0, notJudged: 0}
  for (const r of keep) {
    if (r.kind === 'agree') {
      const v = g(r.text, r.spacyCore)
      if (v && !accepting(v)) { dropped.agreeRejected++; continue }
      labelled.set(r.text, {r, variants: [[r.spacy, 'spacy+rvss', 'agreement']]})
      continue
    }
    const variants = []
    if (r.spacy && accepting(g(r.text, r.spacyCore))) variants.push([r.spacy, 'spacy', 'judge'])
    if (r.rvss && accepting(g(r.text, r.rvssCore))) variants.push([r.rvss, 'rvss', 'judge'])
    if (!variants.length && written.get(r.text)?.accepted) variants.push([written.get(r.text).sop, 'codex', 'judge-codex-written'])
    if (variants.length) labelled.set(r.text, {r, variants})
    else if ((!r.spacy || g(r.text, r.spacyCore)) && (!r.rvss || g(r.text, r.rvssCore))) dropped.notAccepted++
    else dropped.notJudged++
  }
  const csvCell = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
  const poolMeta = new Map()
  const meta = (source, file, n) => {
    const k = source + '/' + file
    if (!poolMeta.has(k)) poolMeta.set(k, new Map(csvRows(join(work, 'pool', source, file.replace('.jsonl', '.csv'))).map(p => [Number(p.n), p])))
    return poolMeta.get(k).get(n)
  }
  const licence = {gsm8k: ['MIT', 'https://opensource.org/license/mit'], oasst2: ['Apache-2.0', 'https://www.apache.org/licenses/LICENSE-2.0'],
    wildchat: ['ODC-BY-1.0', 'https://opendatacommons.org/licenses/by/1-0/']}
  const counts = {}, sourceLines = []
  for (const source of sources) {
    const dir = join(out, source)
    // the rows already exported keep their order; new rows follow in pool order
    const before = existsSync(dir) ? readdirSync(dir).filter(f => /^\d{4}\.csv$/u.test(f)).sort().flatMap(f => csvRows(join(dir, f)).map(r => r.text)) : []
    const mine = [...labelled.values()].filter(l => l.r.source === source), byText = new Map(mine.map(l => [l.text ?? l.r.text, l]))
    const order = [...before.filter(t => byText.has(t)), ...mine.map(l => l.r.text).filter(t => !new Set(before).has(t))]
    const lost = before.filter(t => !byText.has(t)).length
    if (lost) console.error(`${source}: ${lost} rows exported before have no label now (left out)`)
    mkdirSync(dir, {recursive: true})
    for (const f of ['ATTRIBUTION.md', 'LICENSE']) copyFileSync(join(root, 'syntactic/general/real-turns-pending', source, f), join(dir, f))
    const c = (counts[source] = {rows: 0, agreement: 0, judgeSpacy: 0, judgeRvss: 0, judgeWritten: 0, twoCircuits: 0, files: 0, byLength: {}})
    for (let at = 0, k = 1; at < order.length; at += 100, k++) {
      const part = order.slice(at, at + 100).map(t => byText.get(t)), wide = part.some(l => l.variants.length > 1)
      const name = String(k).padStart(4, '0') + '.csv'
      const head = wide ? 'text,sop,source,accepted_by,sop2,source2,accepted_by2,sop3,source3,accepted_by3' : 'text,sop,source,accepted_by'
      const body = part.map(l => [l.r.text, ...l.variants.flat(), ...(wide && l.variants.length === 1 ? ['', '', ''] : []), ...(wide ? ['', '', ''] : [])].map(csvCell).join(','))
      writeFileSync(join(dir, name), head + '\n' + body.join('\n') + '\n')
      c.files++
      part.forEach((l, i) => {
        const p = meta(l.r.source, l.r.file, l.r.n)
        c.rows++
        if (l.variants[0][2] === 'agreement') c.agreement++
        else if (l.variants[0][1] === 'spacy') c.judgeSpacy++
        else if (l.variants[0][1] === 'rvss') c.judgeRvss++
        else c.judgeWritten++
        const w = l.r.text.split(/\s+/u).filter(Boolean).length, lg = w <= 5 ? '1-5' : w <= 10 ? '6-10' : w <= 20 ? '11-20' : w <= 40 ? '21-40' : '41+'
        const kind = l.variants[0][2]; (c.byLength[kind] ??= {})[lg] = (c.byLength[kind][lg] ?? 0) + 1
        if (l.variants.length > 1) c.twoCircuits++
        sourceLines.push(JSON.stringify({row: `${source}/${name}#${i + 1}`, sha256: createHash('sha256').update(l.r.text).digest('hex'), source,
          source_id: p.source_id, turn: p.turn, segment: Number(p.segment), class: l.r.kind, licence: licence[source][0], licence_url: licence[source][1]}))
      })
    }
  }
  writeFileSync(join(out, 'sources.jsonl'), sourceLines.join('\n') + '\n')
  // acceptance per class in the calibration sample and per judge stage, for the README
  const rate = (stage, test = () => true) => {
    let a = 0, n = 0
    for (const [key, v] of grade) if (stageOf.get(key).startsWith(stage) && test(key)) { n++; if (accepting(v)) a++ }
    return {a, n}
  }
  const pct = ({a, n}) => `${a.toLocaleString('en')} of ${n.toLocaleString('en')} (${n ? (100 * a / n).toFixed(1) : '-'}%)`
  const judged = {}
  for (const stage of ['spacy', 'rvss']) {
    const dir = join(work, 'judge', stage)
    for (const source of sources) {
      const s = (judged[stage + ' ' + source] = {a: 0, n: 0})
      for (const f of existsSync(join(dir, source)) ? readdirSync(join(dir, source)).filter(f => f.endsWith('.verdicts.jsonl')) : []) for (const v of lines(join(dir, source, f))) { s.n++; if (accepting(v.grade)) s.a++ }
    }
  }
  const total = Object.values(counts).reduce((s, c) => ({rows: s.rows + c.rows, agreement: s.agreement + c.agreement, judgeSpacy: s.judgeSpacy + c.judgeSpacy, judgeRvss: s.judgeRvss + c.judgeRvss, judgeWritten: s.judgeWritten + c.judgeWritten, twoCircuits: s.twoCircuits + c.twoCircuits}), {rows: 0, agreement: 0, judgeSpacy: 0, judgeRvss: 0, judgeWritten: 0, twoCircuits: 0})
  const groups = ['1-5', '6-10', '11-20', '21-40', '41+'], byLength = {}
  for (const c of Object.values(counts)) for (const [kind, m] of Object.entries(c.byLength)) for (const [lg, x] of Object.entries(m)) (byLength[kind] ??= {})[lg] = (byLength[kind][lg] ?? 0) + x
  const lengthRow = kind => { const m = byLength[kind] ?? {}, all = groups.reduce((a, g) => a + (m[g] ?? 0), 0); return groups.map(g => `${n(m[g] ?? 0)} (${all ? (100 * (m[g] ?? 0) / all).toFixed(1) : 0}%)`).join(' / ') }
  const n = x => x.toLocaleString('en'), day = new Date().toISOString().slice(0, 10)
  const readFiles = new Set(rows.map(r => r.source + '/' + r.file)).size
  const readme = `# Real segments labelled by reader agreement and by a judge

Training labels for the syntax readers on real user text: sentences, list items and other segments cut from real user turns of WildChat, OpenAssistant oasst2 and GSM8K (training split only; the pool is described in [../real-turns-pending/README.md](../real-turns-pending/README.md)). Each segment was read by two readers of soplang-nlu, spaCy and rVSS, and its circuit is kept here when one of these holds:

| How it was accepted | What it means |
| --- | --- |
| \`agreement\` | Both readers wrote a valid circuit with the same core (the form the benchmark compares). The row holds spaCy's circuit; \`source\` is \`spacy+rvss\`. No judge read it. |
| \`judge-codex-written\` | No reader's circuit was accepted; Codex \`gpt-6.2-sol\` wrote a circuit (\`source\` is \`codex\`, \`tests/benchmark/syntax/codex/write-batch.mjs\`, low effort) and a separate Codex judge call (medium effort, verdict mode) accepted it. |
| \`judge\` | The readers wrote different circuits (or only one reader wrote a valid one) and the judge (Codex \`gpt-6.2-sol\`, medium effort, verdict mode of soplang-nlu \`tests/benchmark/syntax/codex/judge-batch.mjs\`) accepted the circuit of \`source\` (\`spacy\` or \`rvss\`). When both readers' different circuits were accepted, spaCy's is in \`sop\` and rVSS's in \`sop2\`. |

**This folder grows.** It is written by \`node tools/real-turns/route-segments.mjs export\` from the readings and verdicts kept locally under \`imported/_work/real-segments-v1/\` (not in git). A re-run keeps the rows already here in their order, fills a second circuit when a new verdict accepts one, and appends new rows; so far ${readFiles} of the 314 pool files are read by both readers. Last export: ${day}.

## Counts

| Source | Rows (files) |
| --- | ---: |
${sources.map(s => `| ${s} | ${n(counts[s].rows)} (${counts[s].files}) |`).join('\n')}
| All | ${n(total.rows)} |

| Accepted by | Rows |
| --- | ---: |
| agreement | ${n(total.agreement)} |
| judge, spaCy's circuit in \`sop\` | ${n(total.judgeSpacy)} |
| judge, rVSS's circuit in \`sop\` (spaCy's rejected or missing) | ${n(total.judgeRvss)} |
| judge-codex-written: no reader's circuit accepted; Codex (\`gpt-6.2-sol\`) wrote the circuit and a separate Codex judge call accepted it (\`source\` is \`codex\`) | ${n(total.judgeWritten)} |
| rows with a second accepted circuit in \`sop2\` | ${n(total.twoCircuits)} |

Rows by length of the segment in words (split at spaces), 1-5 / 6-10 / 11-20 / 21-40 / 41 or more:

| Accepted by | Rows by length |
| --- | --- |
| agreement | ${lengthRow('agreement')} |
| judge | ${lengthRow('judge')} |
| judge-codex-written | ${lengthRow('judge-codex-written')} |

## Stated quality

The judge graded a calibration sample drawn at random from every class (the same segments form the fixed dev set of soplang-nlu \`eval-results/2026-12-04-real-segments-dev/\`, which is therefore left out here). Grades L8, L9 and L10 accept a circuit; L1 to L6 reject it with the kind of error.

| Class of segment | Circuits the judge accepted |
| --- | --- |
| agree: the readers wrote the same core (the rows accepted by \`agreement\`; their expected share of acceptable circuits) | ${pct(rate('calibration/agree-spacy'))} |
| differ: spaCy's circuit | ${pct(rate('calibration/differ-spacy'))} |
| differ: rVSS's circuit | ${pct(rate('calibration/differ-rvss'))} |
| one valid circuit only, spaCy's | ${pct(rate('calibration/one-spacy'))} |
| one valid circuit only, rVSS's | ${pct(rate('calibration/one-rvss'))} |

On the larger judged set (the rows accepted by \`judge\`): first stage, spaCy's circuit of every differ and one segment; second stage, rVSS's circuit where the judge rejected spaCy's or spaCy had none.

| Stage and source | Circuits the judge accepted |
| --- | --- |
${['spacy', 'rvss'].flatMap(st => sources.map(s => `| ${st === 'spacy' ? 'spaCy' : 'rVSS'}, ${s} | ${pct(judged[st + ' ' + s])} |`)).join('\n')}

Circuits written by Codex for segments without an accepted reader circuit (longest first, 15 to 40 words, WildChat first) and judged by Codex (\`gpt-6.2-sol\`, medium effort, verdict mode of \`judge-batch.mjs\`, a fresh call that does not see the writer's reasoning):

| Source | Circuits the judge accepted (written) |
| --- | --- |
${sources.map(s => `| ${s} | ${n(writtenStats[s]?.accepted ?? 0)} of ${n(writtenStats[s]?.judged ?? 0)} judged (${n(writtenStats[s]?.written ?? 0)} written) |`).join('\n')}

Why the written circuits are judged by Codex, not by Claude Opus: on the 300 calibration circuits of spaCy in the differ class the Opus judge agreed with the Codex verdicts on 85% (low effort; 89% at medium effort) and accepted 38 of the 95 circuits Codex rejected (40%; 34 at medium effort), while rejecting 7 of 205 that Codex accepted. Looking at those cases, Codex's rejections were mostly right: the Opus judge is more lenient, and it accepted 95% of the first written circuits. So the written circuits are judged by Codex like the readers' circuits; the Opus verdicts on the first 647 written circuits are kept locally for the comparison and not used.

A judge's acceptance is a verdict of one model, not a human annotation. Rows accepted by agreement had no judge: about one in twenty is expected to be wrong.

## Left out

| Reason | Segments |
| --- | ---: |
| In the real-segment dev set (soplang-nlu \`eval-results/2026-12-04-real-segments-dev/\`) | ${n(left.dev)} |
| Matches an evaluation text (webmeet-dataset \`nlu/\`, the inputs of soplang-nlu \`eval-results/2026-12-04-official-2/\` and \`2026-12-03-public-prompts/\`, the locked dev and fresh-f lists of the v11 brainVSS export), whole or as a sentence or line of it, after lower-casing and collapsing spaces, or as letters and digits only | ${n(left.evaluation)} |
| Text already labelled elsewhere in \`syntactic/\` | ${n(left.labelled)} |
| Repeats a text already taken (exact text) | ${n(left.duplicate)} |
| Neither reader wrote a valid circuit (\`validateSyntax\`) | ${n(left.none)} |
| Agreement that the judge rejected (calibration only) | ${n(dropped.agreeRejected)} |
| Judged, no circuit accepted | ${n(dropped.notAccepted)} |
| Not judged yet, or waiting for the second stage (rVSS after a rejected spaCy circuit) | ${n(dropped.notJudged)} |

## Sources and licences

| Source | Licence |
| --- | --- |
| [WildChat-1M](https://huggingface.co/datasets/allenai/WildChat-1M), Zhao et al., Allen Institute for AI (2024): first user turns | [ODC-BY-1.0](wildchat/LICENSE) ([attribution](wildchat/ATTRIBUTION.md)) |
| [OpenAssistant oasst2](https://huggingface.co/datasets/OpenAssistant/oasst2), OpenAssistant contributors and Köpf et al. (2023): human prompter messages | [Apache-2.0](oasst2/LICENSE) ([attribution](oasst2/ATTRIBUTION.md)) |
| [GSM8K](https://huggingface.co/datasets/openai/gsm8k), OpenAI and Cobbe et al. (2021): questions of the train split | [MIT](gsm8k/LICENSE) ([attribution](gsm8k/ATTRIBUTION.md)) |

Each row's text and circuit carry its source's licence. [sources.jsonl](sources.jsonl) identifies every row by file and row number with the SHA-256 of its text, the upstream ID (\`source_id\`), the turn it was cut from (\`turn\`: file and row of \`../real-turns-pending/\`), the segment's place in the turn (\`segment\`, from 0), its class and licence. Changes: the turn was cut into segments and the syntax annotation was added; the words are the source's.
`
  writeFileSync(join(out, 'README.md'), readme)
  console.log(JSON.stringify({counts, total, left, dropped, judged, evaluationFiles: heldFiles}))
}
