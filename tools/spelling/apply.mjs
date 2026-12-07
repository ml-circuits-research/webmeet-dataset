// Applies spelling corrections to both layers of the dataset (semantic/ and syntax/train/). No language model.
//
//   node tools/spelling/apply.mjs [--file tools/spelling/2026-11-28-corrections.jsonl] [--root DIR] [--dry] [--report FILE]
//        [--knowledge ../sop-knowledge-worlds]
//
// Each line of the corrections file is {old, new, words: [[wrong, right], ...]}. A message is found by its TEXT in
// every file of semantic/ and syntax/train/ (never by file and row). For each row that holds it:
//   - the message cell becomes `new`;
//   - a pair whose two sides are single words (word for word):
//       semantic/  the wrong word is replaced by the right one, as a whole word, in the values of the keys that quote
//                  the message (words, predicate, text, sort, value, name, description, …) in every sop column; then a
//                  key that now repeats another is removed, as tools/check.mjs asks (words = value, sort_words = sort,
//                  name_words = name, a request's words = the whole text);
//       syntax/train/ the wrong word is replaced inside the quoted values of every circuit cell: `sop` and, in a file that has
//                  them, the further variants `sop2`, `sop3` (verb="mkae" -> verb="make");
//   - an inflected word also corrects its stem where a value quotes the stem (coluds -> clouds: sort_words=colud -> cloud);
//   - a semantic row is reported for a human look when a filler wire held the misspelled word alone and its right
//     spelling is not a grammar or filler word of w.lang.en (text=roteight -> rotate: it may be a content word), or when one wrong word is corrected in two ways (cae -> car, cae -> cat: that row's
//     quotes are left as they are, and its syntactic circuit is emptied as below);
//   - a pair that changes where words begin and end (split, merge, moved space: "av atar" -> "avatar"):
//       semantic/  the wrong span is replaced where a value quotes it whole; a row where a part of it is still quoted
//                  alone is reported for a human look;
//       syntax/train/ the cells sop, source and accepted_by, and those of the further variants (sop2, source2,
//                  accepted_by2, sop3, source3, accepted_by3), are emptied, so that the message is labelled again.
// A correction whose `new` is already the text of another message is skipped and reported (texts stay unique).
// Only the files that change are written, and in them only the cells that change; every other byte stays as it is.
// Afterwards `node tools/layers.mjs check` runs on the same root.
import {existsSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join, relative, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2), named = {}, flags = new Set()
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--dry') flags.add('dry')
  else if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i]
}
const root = resolve(named.root ?? join(here, '../..'))
const file = resolve(named.file ?? join(here, '2026-11-28-corrections.jsonl'))
const dry = flags.has('dry')
const knowledge = resolve(named.knowledge ?? process.env.SOP_KNOWLEDGE ?? join(root, '../sop-knowledge-worlds'))
// grammar and filler words of w.lang.en (sop-knowledge-worlds): a filler wire may keep them, so their correction needs no look
const LEXICAL = (() => {
  const dir = join(knowledge, 'docs/worlds/w.lang.en/shards'), words = new Set()
  if (!existsSync(dir)) return words
  for (const f of readdirSync(dir).filter(x => x.endsWith('.sop'))) for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
    if (!/^@\S+ w\.lang\.en\.(skip|closed|imperative\.lead) /u.test(line)) continue
    for (const m of line.matchAll(/ text=("[^"]*"|\S+)/gu)) words.add(m[1].replace(/^"|"$/gu, '').toLowerCase())
  }
  return words
})()

// the keys of semantic wires whose values are words of the message
const QUOTING = new Set(['words', 'predicate', 'text', 'sort', 'sort_words', 'value', 'key_words', 'name', 'name_words', 'description',
  'family_words', 'measure', 'measure_words', 'asked', 'asked_words', 'count_words', 'ids', 'code_words', 'unit'])
// key that repeats another when equal to it (tools/check.mjs: "leave it out")
const REPEATS = {words: 'value', sort_words: 'sort', name_words: 'name'}

const csvFiles = dir => existsSync(dir) ? readdirSync(dir).flatMap(name => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? csvFiles(path) : name.endsWith('.csv') ? [path] : []
}).sort() : []

/** Rows of a CSV text as written, each with its line ending. */
function rawRows(text) {
  const rows = []
  let start = 0, quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') quoted = !quoted
    else if (c === '\n' && !quoted) { rows.push(text.slice(start, i + 1)); start = i + 1 }
  }
  if (start < text.length) rows.push(text.slice(start))
  return rows
}
/** The cells of one raw row as written: {raw, value}[], and the line ending. */
function rawCells(row) {
  const end = row.match(/\r?\n$/u)?.[0] ?? ''
  const body = row.slice(0, row.length - end.length)
  const cells = []
  let i = 0
  while (i <= body.length) {
    let raw = '', value = ''
    if (body[i] === '"') {
      let j = i + 1
      for (; j < body.length; j++) {
        if (body[j] === '"') { if (body[j + 1] === '"') { value += '"'; j++ } else break } else value += body[j]
      }
      raw = body.slice(i, j + 1); i = j + 1
    } else {
      const k = body.indexOf(',', i)
      raw = value = k < 0 ? body.slice(i) : body.slice(i, k); i = k < 0 ? body.length : k
    }
    cells.push({raw, value})
    if (body[i] === ',') i++; else break
  }
  return {cells, end}
}
const encode = (value, wasQuoted) => wasQuoted || /[",\r\n]/u.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
const setCell = (cell, value) => { if (cell.value !== value) { cell.raw = encode(value, cell.raw.startsWith('"')); cell.value = value; return true } return false }

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
const wordRe = (w, flags = 'gu') => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, flags)
const isBoundary = ([wrong, right]) => /\s/u.test(wrong) || /\s/u.test(right)

/** Wires of a semantic sop cell: each line split into its key=value attributes, with offsets. */
const ATTR = /(?<=\s)([a-z_]+)=("(?:[^"\\]|\\.)*"|[^\s"]+)/gu
function mapSemanticValues(sop, fn) {
  return sop.split('\n').map(line => line.replace(ATTR, (all, key, value) => {
    if (!QUOTING.has(key) || value.startsWith('$')) return all
    const quoted = value.startsWith('"'), inner = quoted ? value.slice(1, -1) : value
    const next = fn(inner, key)
    if (next === inner) return all
    return `${key}=${quoted || /\s/u.test(next) ? `"${next}"` : next}`
  })).join('\n')
}
function semanticValues(sop) {
  const out = []
  mapSemanticValues(sop, (inner, key) => { out.push([key, inner]); return inner })
  return out
}
/** Removes keys that repeat another one on the same wire (tools/check.mjs asks to leave them out). */
function dropRepeats(sop, text) {
  return sop.split('\n').map(line => {
    const attrs = {}
    for (const m of line.matchAll(ATTR)) (attrs[m[1]] ??= []).push(m[2].replace(/^"(.*)"$/su, '$1'))
    let out = line
    for (const [key, base] of Object.entries(REPEATS)) {
      if (attrs[key]?.length === 1 && attrs[base]?.length === 1 && attrs[key][0] === attrs[base][0]) out = out.replace(new RegExp(` ${key}=("(?:[^"\\\\]|\\\\.)*"|[^\\s"]+)`, 'u'), '')
    }
    if (/^@\S+ w\.request\.request /u.test(line) && attrs.words?.length === 1 && attrs.words[0] === text) out = out.replace(/ words=("(?:[^"\\]|\\.)*"|[^\s"]+)/u, '')
    return out
  }).join('\n')
}

// a wrong word that the message corrects in two ways ("cae" -> car, "cae" -> cat): which quote is which is unknown
const ambiguous = pairs => new Set(pairs.filter(([w], i) => pairs.some(([w2, r2], j) => j !== i && w2 === w && r2 !== pairs[i][1])).map(([w]) => w))
// the stem pair of an inflected word ("coluds" -> "clouds" also gives "colud" -> "cloud", as a sort_words stem)
const SUFFIXES = ['ing', 'es', 'ed', 'er', 'ly', 's']
function withStems(pairs) {
  const out = [...pairs]
  for (const [w, r] of pairs) {
    if (isBoundary([w, r])) continue
    const suffix = SUFFIXES.find(x => w.toLowerCase().endsWith(x) && r.toLowerCase().endsWith(x) && /^\p{L}{3,}$/u.test(w.slice(0, -x.length)) && /^\p{L}{3,}$/u.test(r.slice(0, -x.length)))
    // a doubled ending (cloudss -> clouds) has no stem pair: its "stem" is the right word itself (clouds -> cloud would undo it)
    if (suffix && w.slice(0, -suffix.length).toLowerCase() !== r.toLowerCase() && !out.some(([w2]) => w2 === w.slice(0, -suffix.length))) out.push([w.slice(0, -suffix.length), r.slice(0, -suffix.length)])
  }
  return out
}
function fixSemantic(sop, pairs, text) {
  let out = sop
  const look = [], skip = ambiguous(pairs)
  for (const pair of withStems(pairs)) {
    const [wrong, right] = pair
    if (skip.has(wrong)) continue
    out = mapSemanticValues(out, inner => inner.replace(wordRe(wrong), right))
  }
  for (const pair of pairs) {
    const [wrong, right] = pair
    // a part of a split/merged span, a word corrected in two ways, or the wrong word in another case, still quoted
    const parts = isBoundary(pair) ? wrong.split(/\s+/u) : [wrong]
    const left = semanticValues(out).filter(([, v]) => parts.some(p => wordRe(p, 'iu').test(v) && !wordRe(p, 'iu').test(text)))
    if (left.length) look.push({pair, why: skip.has(wrong) ? 'one wrong word corrected in two ways' : 'still quoted', still: left.map(([k, v]) => `${k}=${v}`)})
    // the misspelled word had been written off as filler: with its right spelling it may be content (tools/check.mjs)
    const filler = out.split('\n').filter(l => / w\.request\.filler /u.test(l) && (l.match(/ text=("[^"]*"|\S+)/u)?.[1] ?? '').replace(/^"|"$/gu, '') === right && !LEXICAL.has(right.toLowerCase()))
    if (filler.length && !isBoundary(pair)) look.push({pair, why: 'the corrected word is in a filler wire', still: filler})
  }
  // only on the lines this correction changed: a repeat that was there before is left to tools/check.mjs
  const before = sop.split('\n')
  const kept = out.split('\n').map((line, i) => line === before[i] ? line : dropRepeats(line, text)).join('\n')
  return {sop: kept, look, dropped: kept !== out}
}
function fixSyntactic(sop, pairs) {
  let out = sop
  for (const [wrong, right] of pairs) out = out.replace(/"((?:[^"\\]|\\.)*)"/gu, (all, inner) => `"${inner.replace(wordRe(wrong), right)}"`)
  return out
}

// --- load
const corrections = readFileSync(file, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l))
const layers = {semantic: join(root, 'legacy/semantic'), syntactic: join(root, 'syntax/train')}
const files = {}          // path -> {rows, header, changed}
const where = {semantic: new Map(), syntactic: new Map()}   // text -> [{path, k}]
for (const [layer, dir] of Object.entries(layers)) for (const path of csvFiles(dir)) {
  const rows = rawRows(readFileSync(path, 'utf8'))
  const header = rawCells(rows[0]).cells.map(c => c.value)
  files[path] = {rows, header, changed: false, layer}
  for (let k = 1; k < rows.length; k++) {
    const text = rawCells(rows[k]).cells[0].value
    if (!where[layer].has(text)) where[layer].set(text, [])
    where[layer].get(text).push({path, k})
  }
}

const report = {corrections: corrections.length, applied: 0, notFound: [], collisions: [], semanticRows: 0, syntacticRows: 0,
  semanticSopChanged: 0, syntacticSopChanged: 0, syntacticWordNotInCircuit: 0, syntacticEmptied: [], repeatsDropped: 0, needsLook: []}
const olds = new Set(corrections.map(c => c.old)), seenNew = new Map()
for (const c of corrections) {
  if (!where.semantic.has(c.old) && !where.syntactic.has(c.old)) { report.notFound.push(c.old); continue }
  const taken = (where.semantic.has(c.new) && !olds.has(c.new)) || seenNew.has(c.new)
  if (taken) { report.collisions.push({old: c.old, new: c.new, with: seenNew.get(c.new) ?? c.new}); continue }
  seenNew.set(c.new, c.old)
  // a pair that changes word boundaries, or a wrong word corrected in two ways, sends the syntactic row to be labelled again
  const twoWays = ambiguous(c.words)
  const word = c.words.filter(p => !isBoundary(p)), boundary = c.words.filter(p => isBoundary(p) || twoWays.has(p[0]))
  for (const layer of ['semantic', 'syntactic']) for (const {path, k} of where[layer].get(c.old) ?? []) {
    const f = files[path], {cells, end} = rawCells(f.rows[k])
    setCell(cells[0], c.new)
    if (layer === 'semantic') {
      report.semanticRows++
      let changed = false
      for (let col = 1; col < cells.length; col++) {
        if (!cells[col].value.trim()) continue
        const before = cells[col].value
        const {sop, look, dropped} = fixSemantic(before, c.words, c.new)
        if (dropped) report.repeatsDropped++
        if (setCell(cells[col], sop)) changed = true
        if (look.length) report.needsLook.push({file: relative(root, path), row: k, column: f.header[col], old: c.old, new: c.new, look})
      }
      if (changed) report.semanticSopChanged++
    } else {
      report.syntacticRows++
      const col = name => f.header.indexOf(name)
      // the primary circuit and the further variants of the row, each with its source and accepted_by
      const VARIANTS = [['sop', 'source', 'accepted_by'], ['sop2', 'source2', 'accepted_by2'], ['sop3', 'source3', 'accepted_by3']]
      const circuits = VARIANTS.map(([name]) => cells[col(name)]).filter(cell => cell?.value)
      if (boundary.length) {
        if (circuits.length) report.syntacticEmptied.push({file: relative(root, path), row: k, old: c.old, new: c.new})
        for (const name of VARIANTS.flat()) if (cells[col(name)]) setCell(cells[col(name)], '')
      } else if (circuits.length) {
        let fixed = false
        for (const cell of circuits) if (setCell(cell, fixSyntactic(cell.value, withStems(word)))) fixed = true
        if (fixed) report.syntacticSopChanged++
        else report.syntacticWordNotInCircuit++
      }
    }
    f.rows[k] = cells.map(x => x.raw).join(',') + end
    f.changed = true
  }
  report.applied++
}

const changedFiles = Object.entries(files).filter(([, f]) => f.changed)
if (!dry) for (const [path, f] of changedFiles) writeFileSync(path, f.rows.join(''))
report.filesChanged = changedFiles.length
const summary = {...report, notFound: report.notFound.length, collisions: report.collisions.length, syntacticEmptied: report.syntacticEmptied.length, needsLook: report.needsLook.length}
console.log(JSON.stringify(summary, null, 2))
if (named.report) writeFileSync(resolve(named.report), JSON.stringify(report, null, 2))
if (!dry) {
  const check = spawnSync(process.execPath, [join(root, 'tools/layers.mjs'), 'check'], {cwd: root, encoding: 'utf8'})
  process.stdout.write(check.stdout); process.stderr.write(check.stderr)
  console.log(`layers check exit ${check.status}`)
  process.exitCode = check.status
}
