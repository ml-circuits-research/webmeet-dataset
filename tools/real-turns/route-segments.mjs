// Compare the readers' circuits on the real segments, prepare judge packets and export training labels.
//   node tools/real-turns/route-segments.mjs stats
//   node tools/real-turns/route-segments.mjs sample [--per 100] [--seed real-segments-calibration-1]
//   node tools/real-turns/route-segments.mjs packets --stage spacy|rvss [--max 9000] [--sources wildchat,oasst2,gsm8k]
//       [--min-words 15 --max-words 40 --longest-first yes|count]
//   node tools/real-turns/route-segments.mjs write-list [--max 6000] [--min-words 15 --max-words 40] [--sources wildchat,oasst2,gsm8k]
//   node tools/real-turns/route-segments.mjs export
//   long-segment run (2026-12-05, soplang-nlu eval-results/2026-12-05-long-labels/):
//   node tools/real-turns/route-segments.mjs long-pool | long-select [--total 3000 --c21 500 --targeted 1500 --dry yes] | long-write-list [--all yes]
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
// Segments of the dev set, evaluation texts and texts already in syntax/train/ are left out. A packet only grows (rows
// are appended), so its verdicts stay valid; --max caps the circuits of the stage (pool files are taken in an order
// that interleaves the sources by their size). Judge them with: sh tools/real-turns/judge-labels.sh 4 <judge/stage>.
// export writes syntax/train/general/real-segments/<source>/NNNN.csv (100 rows a file) with sources.jsonl, README.md and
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
  for (const file of walk(join(root, 'syntax/eval/nlu'))) {
    if (file.endsWith('.csv')) { const [header, ...body] = readCsv(readFileSync(file, 'utf8')); for (const r of body) if (r[0]) addText(r[0]); files.nlu++ }
    else if (file.endsWith('.jsonl')) { json(file); files.nlu++ }
  }
  // the official benchmark v3 (2026-12-04): the texts read (read.csv) and the pieces, NLU messages and labels it lists
  for (const name of ['read.csv', 'pieces.csv', 'nlu.csv', 'labels.csv']) {
    const file = join(nlu, 'eval-results/2026-12-04-official-3', name)
    if (!existsSync(file)) throw Error('Missing evaluation input: ' + file)
    const [header, ...body] = readCsv(readFileSync(file, 'utf8')), k = header.indexOf('text')
    for (const r of body) if (r[k]) addText(r[k])
    files.evaluation++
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
// Texts already labelled in syntax/train/ (outside this export): tools/layers.mjs keeps every text of syntax/train/ unique.
const out = join(root, 'syntax/train/general/real-segments')
function labelledElsewhere() {
  const seen = new Set(), dir = join(root, 'syntax/train')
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

// long-pool: the candidates of the long-segment run (2026-12-05, soplang-nlu eval-results/2026-12-05-long-labels/): the
// eligible segments with no accepted circuit (differ and one) whose text was not given to the Codex writer before, with
// their length in words, the largest list in either reader's circuit (members of one syntax.coordination) and the
// earlier verdicts on the readers' circuits. Written to imported/_work/real-segments-v1/long/candidates.jsonl.
if (action === 'long-pool') {
  const {grade} = verdictsOf(), {keep, left} = eligible(), have = new Set(writtenTexts())
  const words = text => text.split(/\s+/u).filter(Boolean).length
  const members = sop => Math.max(0, ...String(sop ?? '').split('\n').filter(l => /\ssyntax\.coordination\b/u.test(l)).map(l => (l.match(/\bconjunct=/gu) ?? []).length))
  const accepted = (text, c) => c && accepting(grade.get(text + '\0' + c))
  const open = keep.filter(r => r.kind !== 'agree' && !accepted(r.text, r.spacyCore) && !accepted(r.text, r.rvssCore) && !have.has(r.text))
  mkdirSync(join(work, 'long'), {recursive: true})
  writeFileSync(join(work, 'long/candidates.jsonl'), open.map(r => JSON.stringify({source: r.source, file: r.file, n: r.n, text: r.text, kind: r.kind,
    words: words(r.text), members: Math.max(members(r.spacy), members(r.rvss)), separators: (r.text.match(/[,;]\s/gu) ?? []).length,
    spacyGrade: r.spacy ? grade.get(r.text + '\0' + r.spacyCore) ?? null : null, rvssGrade: r.rvss ? grade.get(r.text + '\0' + r.rvssCore) ?? null : null,
    spacy: r.spacy, rvss: r.rvss})).join('\n') + '\n')
  // brainVSS c13 reads every 21-40-word candidate and 1,500 of 11-20 words (seeded hash), so that the selection can
  // take segments where c13 and spaCy disagree:  node tools/real-turns/read-segments.mjs brainvss i/4 long/c13/input.csv long/c13/read.jsonl
  const rank = r => createHash('sha256').update('long-c13-1\0' + r.text).digest('hex')
  const forC13 = [...open.filter(r => words(r.text) >= 21 && words(r.text) <= 40),
    ...open.filter(r => words(r.text) >= 11 && words(r.text) <= 20).sort((a, b) => rank(a).localeCompare(rank(b))).slice(0, 1500)]
  const csvCell = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
  mkdirSync(join(work, 'long/c13'), {recursive: true})
  writeFileSync(join(work, 'long/c13/input.csv'), 'n,text\n' + forC13.map((r, i) => (i + 1) + ',' + csvCell(r.text)).join('\n') + '\n')
  console.log(JSON.stringify({candidates: open.length, forC13: forC13.length, leftOut: left}))
}

// long-select: the segments of the long-segment run, from long/candidates.jsonl and brainVSS c13's readings
// (long/c13/read.*.jsonl): every segment of 41 or more words, every segment with a list of 6 or more members (in
// either reader's circuit) or 5 or more ", " / "; " separators, --c21 segments of 21-40 words where c13's core differs
// from spaCy's (or c13 has no valid circuit), then segments of 11-20 words where they differ, up to --total
// (order by a seeded hash). Route: spacy-first when spaCy's circuit was never judged (DeepSeek judges it; rejected ones
// go to the writer), write otherwise. Writes long/selected.jsonl and the judge packets long/spacy/NNNN.csv (n, text, sop).
// long-write-list: the selected segments whose spaCy circuit DeepSeek did not accept (or that have none, or that the
// Codex judge rejected before), for write-batch.mjs: long/write/NNNN.csv (n, text), 300 rows a file, longest first.
const long = join(work, 'long'), csvCellL = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
const packetFiles = dir => existsSync(dir) ? readdirSync(dir).filter(f => /^\d{4}\.csv$/u.test(f)).sort() : []
const writePackets = (dir, list, cells) => {
  mkdirSync(dir, {recursive: true})
  for (let at = 0, k = 1; at < list.length; at += 300, k++)
    writeFileSync(join(dir, String(k).padStart(4, '0') + '.csv'), 'n,' + cells.join(',') + '\n' + list.slice(at, at + 300).map((r, i) => [i + 1, ...cells.map(c => r[c])].map(x => csvCellL(String(x))).join(',')).join('\n') + '\n')
}
// Patterns of the targeted share: function words, punctuation, word forms (endings) and the clause forms of spaCy's
// circuit only; no nouns or adjectives. One test per construction group, on the text and spaCy's circuit.
const sopLines = sop => String(sop).split('\n').map(l => { const m = l.match(/^@(\S+)\s+syntax\.(\w+)(.*)$/u); return m && {id: m[1], kind: m[2], rest: m[3]} }).filter(Boolean)
const targetedGroups = {
  // imperative starting a sentence after another sentence; a subject nominal with a relation of its own (a long
  // nominal before the verb); a quoted question inside a sentence
  'clause form': (text, sop) => {
    const ls = sopLines(sop), forms = ls.filter(l => l.kind === 'clause').map(l => (l.rest.match(/form=(\w+)/u) ?? [])[1])
    const imperativeAfter = forms.includes('imperative') && forms.some(f => f !== 'imperative') && /[.!?:]\s+[A-Z]/u.test(text)
    const subjects = new Set(ls.filter(l => l.kind === 'clause').flatMap(l => [...l.rest.matchAll(/subject=\$(\S+)/gu)].map(m => m[1])))
    const longSubject = ls.some(l => l.kind === 'relation' && subjects.has((l.rest.match(/from=\$(\S+)/u) ?? [])[1]))
      || /^(The|A|An|My|Our|Your|His|Her|Their|Its|This|That|These|Those)\s+(\S+\s+){1,4}(of|for|in|on|with|from)\s+(\S+\s+){1,5}(says|said|is|are|was|were|has|have|will|can|should|must)\b/u.test(text)
    const quotedQuestion = /\S\s+["“'][^"”]{3,}\?["”']/u.test(text)
    return imperativeAfter || longSubject || quotedQuestion
  },
  // passives and auxiliary chains, perfect forms, contractions
  'compound verb group': text =>
    /\b(am|is|are|was|were|be|been|being)\s+(\w+ly\s+|then\s+|not\s+|also\s+|still\s+)?\w+(ed|en|wn|ght)\b/iu.test(text)
    || /\b(would|will|could|should|might|must|can|may|shall)\s+(not\s+|also\s+)?(like\s+to\s+)?(be|have)\s+(\w+ly\s+)?\w+(ed|en|wn|ght|ing)\b/iu.test(text)
    || /\b(has|have|had)\s+(\w+ly\s+|not\s+|already\s+|just\s+)?\w+(ed|en|wn|ght)\b/iu.test(text)
    || /\b\w+['’](s|re|m|ve|ll|d)\s+(\w+ly\s+|not\s+)?\w+(ing|ed|en)\b/iu.test(text) || /n['’]t\s+(be\s+|have\s+)?\w+/iu.test(text),
  // purpose and complement infinitives, participle clauses, a gerund after a verb
  'nonfinite clause': text =>
    /\bto\s+be\s+able\s+to\b|\bin\s+order\s+to\b|\bso\s+as\s+to\b/iu.test(text)
    || /\b\w+(ed|s)\s+(\w+\s+){0,3}to\s+(be\s+)?\w+(e|ate|ize|ise|en|y)\b/iu.test(text)
    || /(^|[,;]\s+)\w+ing\s+(the|a|an|my|your|his|her|their|our|its|this|that|these|those|with|to|for|on|in|at|it|them)\b/iu.test(text)
    || /\b(using|tasked\s+with|by)\s+(\S+\s+){1,4}to\s+\w+/iu.test(text)
    || /\b(go|goes|went|going|keep|keeps|kept|start|starts|started|stop|stops|stopped|enjoy|enjoys|finish|finished|avoid|avoids|try|tries|tried|begin|began)\s+\w+ing\b/iu.test(text),
  // a when/if/until clause before the main clause, a subject after a fronted phrase, coordinated clauses, vocatives
  'attachment': text =>
    /(^|[.!?]\s+)(When|If|Until|While|Before|After|Once|Unless|Although|Though|Because|Since|As\s+soon\s+as|Whenever)\b[^.,;!?]{3,},\s+\S/u.test(text)
    || /(^|[.!?]\s+)(In|On|At|For|During|After|Before|With|Without|By|From|Under)\b[^.,;!?]{3,},\s+(I|you|he|she|it|we|they|the|a|an|my|your|this|there)\b/u.test(text)
    || /,?\s+(and|but|or)\s+(no|not|the|a|an|it|he|she|they|we|I|you|there|this|that|these|those|his|her|their|my|your)\s+(\S+\s+){0,3}(should|will|would|can|could|must|is|are|was|were|has|have|had|does|do|did)\b/u.test(text)
    || /^(Hi|Hello|Hey|Dear|Ok|OK|Okay|Please)?\s*[A-Z][\w-]+,\s+[A-Z][\w-]*\s+(is|are|was|were|has|have|will|can|could|would|should|do|does|did)\b/u.test(text)
}
if (action === 'long-select') {
  if (existsSync(join(long, 'selected.jsonl'))) { console.error('Refused: long/selected.jsonl exists (its packets carry verdicts).'); process.exit(1) }
  let total = Number(named.total ?? 3000)
  const c21 = Number(named.c21 ?? 500), targetedPool = {}
  // near copies of the official benchmark v3 texts are left out too: any shared run of 8 words (letters and digits form)
  const grams = text => { const w = loose(text).split(' ').filter(Boolean), g = []; for (let i = 0; i + 8 <= w.length; i++) g.push(w.slice(i, i + 8).join(' ')); return g }
  const benchGrams = new Set(csvRows(join(nlu, 'eval-results/2026-12-04-official-3/read.csv')).flatMap(r => grams(r.text)))
  const allCand = lines(join(long, 'candidates.jsonl')), cand = allCand.filter(r => !grams(r.text).some(g => benchGrams.has(g)))
  console.error(`near copies of official-3 texts left out: ${allCand.length - cand.length}`)
  const c13 = new Map(readdirSync(join(long, 'c13')).filter(f => /^read\..*\.jsonl$/u.test(f)).flatMap(f => lines(join(long, 'c13', f))).map(r => [r.text, r.sop]))
  const rank = r => createHash('sha256').update('long-select-1\0' + r.text).digest('hex'), byRank = (a, b) => rank(a).localeCompare(rank(b))
  const c13State = r => { if (!c13.has(r.text)) return null; const c = core(r.text, c13.get(r.text)); return !c ? 'invalid' : r.spacy && c === core(r.text, r.spacy) ? 'same' : 'differ' }
  const taken = new Set(), out = []
  const take = (list, group, max = Infinity) => { for (const r of list.sort(byRank)) { if (out.length >= total || max <= 0) break; if (taken.has(r.text)) continue; taken.add(r.text); out.push({...r, group, c13: c13State(r)}); max-- } }
  take(cand.filter(r => r.words >= 41), '41+')
  take(cand.filter(r => r.members >= 6 || r.separators >= 5), 'list')
  take(cand.filter(r => r.words >= 21 && r.words <= 40 && ['differ', 'invalid'].includes(c13State(r))), '21-40 c13-differs', c21)
  take(cand.filter(r => r.words >= 11 && r.words <= 20 && ['differ', 'invalid'].includes(c13State(r))), '11-20 c13-differs')
  // The targeted share (owner, 2026-12-05): --targeted more segments (default 1,500, a quarter per group) with the
  // constructions brainVSS c13 gets wrong on real text, found by function-word and form patterns only (patterns were
  // designed from the judge's notes on c13's rejected benchmark pieces; no benchmark text is used). 6-40 words,
  // 6-25 preferred (taken first).
  const perGroup = Math.round(Number(named.targeted ?? 1500) / 4), cap = out.length + 4 * perGroup
  for (const [group, test] of Object.entries(targetedGroups)) {
    const pool = cand.filter(r => r.words >= 6 && r.words <= 40 && r.spacy && test(r.text, r.spacy))
    const short = pool.filter(r => r.words <= 25), longer = pool.filter(r => r.words > 25)
    const before = out.length, all = total
    total = Math.min(cap, out.length + perGroup)
    take(short, 'targeted: ' + group); take(longer, 'targeted: ' + group)
    total = all
    targetedPool[group] = {matching: pool.length, taken: out.length - before}
  }
  for (const r of out) r.route = r.spacy && !r.spacyGrade ? 'spacy-first' : 'write'
  if (named.dry === 'yes') {
    const count = {}
    for (const r of out) { const k = r.group + ' / ' + r.route; count[k] = (count[k] ?? 0) + 1 }
    console.log(JSON.stringify({dry: true, selected: out.length, count, targetedPool}, null, 1))
    for (const r of out.filter(r => r.group.startsWith('targeted')).slice(0, Number(named.show ?? 0))) console.log(r.group, '|', r.text)
    process.exit(0)
  }
  writeFileSync(join(long, 'selected.jsonl'), out.map(r => JSON.stringify({text: r.text, source: r.source, file: r.file, n: r.n, kind: r.kind, words: r.words,
    members: r.members, separators: r.separators, group: r.group, c13: r.c13, route: r.route, spacyGrade: r.spacyGrade})).join('\n') + '\n')
  writePackets(join(long, 'spacy'), out.filter(r => r.route === 'spacy-first').map(r => ({text: r.text, sop: r.spacy})), ['text', 'sop'])
  const count = {}
  for (const r of out) { const k = r.group + ' / ' + r.route; count[k] = (count[k] ?? 0) + 1 }
  console.log(JSON.stringify({selected: out.length, count, c13Read: c13.size, targetedPool}))
}
// The DeepSeek verdicts of the long run, by text: spaCy's circuit (long/spacy) and the written circuit (long/write).
function longVerdicts(dir, withSop) {
  const out = new Map()
  for (const f of packetFiles(dir)) {
    const base = join(dir, f.replace(/\.csv$/u, '')), byN = new Map(csvRows(join(dir, f)).map(r => [Number(r.n), r]))
    const circuits = withSop ? null : new Map(lines(base + '.circuits.jsonl').map(r => [r.n, r]))
    for (const v of lines(base + '.verdicts.jsonl')) {
      const r = withSop ? byN.get(v.n) : circuits.get(v.n)
      if (!r || !core(r.text, r.sop)) continue
      if (!out.has(r.text)) out.set(r.text, {sop: r.sop, grade: v.grade, accepted: accepting(v.grade)})
    }
    if (!withSop) for (const r of circuits.values()) if (!out.has(r.text)) out.set(r.text, {sop: r.sop, grade: null, accepted: false})
  }
  return out
}
if (action === 'long-write-list') {
  // the list only grows: rows listed before keep their packets; --only write takes only the segments routed to the
  // writer from the start (their spaCy circuit was rejected before or is missing), so writing can begin before the
  // DeepSeek judge has finished the spaCy circuits
  const sel = lines(join(long, 'selected.jsonl')), spacyV = longVerdicts(join(long, 'spacy'), true), dir = join(long, 'write')
  const listed = new Set(packetFiles(dir).flatMap(f => csvRows(join(dir, f)).map(r => r.text)))
  // --all yes: every selected segment goes to the writer (the run's calibration found DeepSeek too lenient on spaCy's
  // circuits for the spacy-first route: eval-results/2026-12-05-long-labels/)
  const ready = r => named.all === 'yes' || r.route === 'write' || (named.only !== 'write' && spacyV.has(r.text) && !spacyV.get(r.text).accepted)
  const list = sel.filter(r => ready(r) && !listed.has(r.text)).sort((a, b) => b.words - a.words)
  mkdirSync(dir, {recursive: true})
  let k = packetFiles(dir).length
  for (let at = 0; at < list.length; at += 300) writeFileSync(join(dir, String(++k).padStart(4, '0') + '.csv'), 'n,text\n' + list.slice(at, at + 300).map((r, i) => (i + 1) + ',' + csvCellL(r.text)).join('\n') + '\n')
  const waiting = sel.filter(r => r.route === 'spacy-first' && !spacyV.has(r.text)).length
  console.log(JSON.stringify({added: list.length, listedBefore: listed.size, spacyAccepted: [...spacyV.values()].filter(v => v.accepted).length, spacyNotJudgedYet: waiting}))
}

// Every eligible segment with its accepted circuits (labelled) or the reason it has none (dropped, unlabelled).
function classify() {
  const {grade, stageOf} = verdictsOf(), {keep, left, files: heldFiles} = eligible(), {out: written, stats: writtenStats} = writtenOf()
  const longSpacy = longVerdicts(join(long, 'spacy'), true), longWritten = longVerdicts(join(long, 'write'), false)
  const g = (text, c) => grade.get(text + '\0' + c)
  const labelled = new Map(), dropped = {agreeRejected: 0, notAccepted: 0, notJudged: 0}, unlabelled = []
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
    if (!variants.length && r.spacy && longSpacy.get(r.text)?.accepted && longSpacy.get(r.text).sop === r.spacy) variants.push([r.spacy, 'spacy', 'judge-deepseek'])
    if (!variants.length && longWritten.get(r.text)?.accepted) variants.push([longWritten.get(r.text).sop, 'codex', 'judge-deepseek-written'])
    if (variants.length) labelled.set(r.text, {r, variants})
    else if ((!r.spacy || g(r.text, r.spacyCore)) && (!r.rvss || g(r.text, r.rvssCore))) { dropped.notAccepted++; unlabelled.push({...r, why: 'judged, no circuit accepted'}) }
    else { dropped.notJudged++; unlabelled.push({...r, why: 'not judged yet'}) }
  }
  return {grade, stageOf, keep, left, heldFiles, written, writtenStats, labelled, dropped, unlabelled}
}
// leftover: the eligible segments with no accepted circuit (judged and rejected, or never judged), for another writer
// (the real-prose label set of 2026-12-05, tools/real-prose/). Writes <out> as JSON lines {source, file, n, text, why}.
if (action === 'leftover') {
  const {unlabelled, dropped} = classify()
  writeFileSync(named.out, unlabelled.map(r => JSON.stringify({source: r.source, file: r.file, n: r.n, text: r.text, why: r.why})).join('\n') + '\n')
  console.log(JSON.stringify({leftover: unlabelled.length, dropped}))
}
if (action === 'export') {
  const {grade, stageOf, keep, left, heldFiles, written, writtenStats, labelled, dropped} = classify()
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
    for (const f of ['ATTRIBUTION.md', 'LICENSE']) copyFileSync(join(root, 'syntax/train/general/real-turns-pending', source, f), join(dir, f))
    const c = (counts[source] = {rows: 0, agreement: 0, judgeSpacy: 0, judgeRvss: 0, judgeWritten: 0, deepseekSpacy: 0, deepseekWritten: 0, twoCircuits: 0, files: 0, byLength: {}})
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
        else if (l.variants[0][2] === 'judge-deepseek') c.deepseekSpacy++
        else if (l.variants[0][2] === 'judge-deepseek-written') c.deepseekWritten++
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
  const total = Object.values(counts).reduce((s, c) => Object.fromEntries(Object.keys(s).map(k => [k, s[k] + c[k]])), {rows: 0, agreement: 0, judgeSpacy: 0, judgeRvss: 0, judgeWritten: 0, deepseekSpacy: 0, deepseekWritten: 0, twoCircuits: 0})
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
| \`judge-deepseek\` | Long-segment run (2026-12-05): spaCy's circuit, never judged before, accepted by DeepSeek \`deepseek-v4-1-flash-1017\` through Mistral Vibe (thinking low, verdict mode of \`judge-batch.mjs\`). \`source\` is \`spacy\`. |
| \`judge-deepseek-written\` | Long-segment run (2026-12-05): no reader's circuit accepted; Codex \`gpt-6.2-sol\` wrote a circuit (low effort) and DeepSeek (as above) accepted it. \`source\` is \`codex\`. |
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
| judge-deepseek: spaCy's circuit accepted by DeepSeek (long-segment run) | ${n(total.deepseekSpacy)} |
| judge-deepseek-written: Codex wrote the circuit and DeepSeek accepted it (long-segment run) | ${n(total.deepseekWritten)} |
| rows with a second accepted circuit in \`sop2\` | ${n(total.twoCircuits)} |

Rows by length of the segment in words (split at spaces), 1-5 / 6-10 / 11-20 / 21-40 / 41 or more:

| Accepted by | Rows by length |
| --- | --- |
| agreement | ${lengthRow('agreement')} |
| judge | ${lengthRow('judge')} |
| judge-codex-written | ${lengthRow('judge-codex-written')} |
| judge-deepseek | ${lengthRow('judge-deepseek')} |
| judge-deepseek-written | ${lengthRow('judge-deepseek-written')} |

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

Long-segment run (2026-12-05, soplang-nlu \`eval-results/2026-12-05-long-labels/\`): ${n(total.deepseekWritten)} rows accepted by \`judge-deepseek-written\`, from segments of 41 or more words, segments with long lists, segments where brainVSS c13 and spaCy disagree and segments with constructions c13 gets wrong. DeepSeek is more lenient than the Codex judge on these circuits: on 100 earlier long circuits written by Codex (half accepted, half rejected by the Codex judge) it accepted 50 of the 50 Codex accepted and 44 of the 50 Codex rejected. Codex rejected about 8% of the circuits it wrote in the earlier run, so roughly 7% of these rows are expected to be circuits the Codex judge would reject. The cheaper route (spaCy's circuit accepted by DeepSeek, without Codex) was not used: DeepSeek accepted 14 of 50 long and 28 of 50 short spaCy circuits that Codex rejected.

A judge's acceptance is a verdict of one model, not a human annotation. Rows accepted by agreement had no judge: about one in twenty is expected to be wrong.

## Left out

| Reason | Segments |
| --- | ---: |
| In the real-segment dev set (soplang-nlu \`eval-results/2026-12-04-real-segments-dev/\`) | ${n(left.dev)} |
| Matches an evaluation text (webmeet-dataset \`nlu/\`, the inputs of soplang-nlu \`eval-results/2026-12-04-official-2/\`, \`2026-12-04-official-3/\` (\`read.csv\`, \`pieces.csv\`, \`nlu.csv\`, \`labels.csv\`) and \`2026-12-03-public-prompts/\`, the locked dev and fresh-f lists of the v11 brainVSS export), whole or as a sentence or line of it, after lower-casing and collapsing spaces, or as letters and digits only | ${n(left.evaluation)} |
| Text already labelled elsewhere in \`syntax/train/\` | ${n(left.labelled)} |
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
