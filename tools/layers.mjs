// The checks of the dataset's layout (README.md). No language model is involved.
// The webmeet messages stand in two layers kept as mirrors: legacy/semantic/ (the old semantic circuits) and
// syntax/train/ (the syntax labels): the same paths, the same messages in the same order, different circuits.
//
//   node tools/layers.mjs split [--max 100] [--dry]
//       Splits every file of legacy/semantic/ that holds more than --max messages into parts
//       <name>.01.csv, <name>.02.csv, … of at most --max messages each, in the order of the file.
//       Every part repeats the header. The bytes of every row are kept as they are: the header
//       followed by the rows of all parts is the original file, and this is checked before the
//       original is removed. A file of syntax/train/ with the same path is split at the same rows.
//   node tools/layers.mjs check
//       1. The mirror: every file of syntax/train/ outside syntax/train/general/ has a file of legacy/semantic/ with
//          the same path, and both hold the same messages in the same order; every text of syntax/train/ is unique,
//          and a file of syntax/train/general/ holds at most 100 messages.
//       2. The train/eval rule (tools/eval-rule.mjs: a folder named eval is never training data):
//          - syntax/eval/nlu: files of at most 100 messages, every text unique, and no text of it in syntax/train/ or
//            legacy/semantic/, also up to case, spaces and punctuation;
//          - syntax/eval/real-turns: no real turn is a text of syntax/train/;
//          - semantic-goal/eval: no input of it is an input of semantic-goal/train/; no input of semantic-goal/eval/fresh
//            is a message of syntax/train/ either;
//          - corpus-annotations/eval: no input of it is, up to case, spaces and punctuation, an input of
//            corpus-annotations/train/, a message of syntax/train/ or legacy/semantic/, or an input of semantic-goal/train/;
//          - every folder named eval is one of those above, and the only folder named legacy is the top-level legacy/
//            (legacy data never reaches training).
//       Prints every problem and exits with 1 when there is one.
import {existsSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {dirname, join, relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {evalDirs, legacyDirs} from './eval-rule.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const LAYERS = {semantic: join(root, 'legacy/semantic'), syntactic: join(root, 'syntax/train')}
const SG = {train: join(root, 'semantic-goal/train'), eval: join(root, 'semantic-goal/eval')}

/** The rows of a CSV text as they are written, each with its line ending; a line break inside quotes does not end a row. */
export function rawRows(text) {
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

/** The first cell of a row as written, unquoted: the message. */
export function firstCell(row) {
  if (!row.startsWith('"')) { const end = row.search(/[,\r\n]/u); return end < 0 ? row : row.slice(0, end) }
  let cell = ''
  for (let i = 1; i < row.length; i++) {
    if (row[i] !== '"') cell += row[i]
    else if (row[i + 1] === '"') { cell += '"'; i++ } else break
  }
  return cell
}

/** The rows of a CSV text as lists of cells (quotes, doubled quotes and line breaks inside quotes). */
export function parseCsv(text) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c; continue }
    if (c === '"') quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/u, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

/** The parts of a file: [[header, ...rows]] with at most `max` rows after the header. */
export function partsOf(rows, max) {
  const [header, ...body] = rows
  const parts = []
  for (let at = 0; at < body.length; at += max) parts.push([header, ...body.slice(at, at + max)])
  return parts
}

const csvFiles = dir => existsSync(dir) ? readdirSync(dir).flatMap(name => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? csvFiles(path) : name.endsWith('.csv') ? [path] : []
}).sort() : []
const partName = (file, k) => file.replace(/\.csv$/u, '.' + String(k + 1).padStart(2, '0') + '.csv')
// the last row of a part ends with a line break, also when it was the last row of a file that did not
const closed = (rows, newline) => rows.map((row, k) => k === rows.length - 1 && !row.endsWith('\n') ? row + newline : row)

function split(max, dry) {
  let files = 0, made = 0
  for (const file of csvFiles(LAYERS.semantic)) {
    const text = readFileSync(file, 'utf8'), rows = rawRows(text)
    if (rows.length - 1 <= max) continue
    const newline = rows[0].endsWith('\r\n') ? '\r\n' : '\n'
    const parts = partsOf(rows, max)
    // nothing is lost and nothing changes: the header and the rows of the parts are the file
    const again = rows[0] + parts.map(part => part.slice(1).join('')).join('')
    if (again !== text) throw new Error('The parts of ' + file + ' do not give the file back')
    const mirror = join(LAYERS.syntactic, relative(LAYERS.semantic, file))
    let mirrorParts = null
    if (existsSync(mirror)) {
      const mirrorRows = rawRows(readFileSync(mirror, 'utf8'))
      if (mirrorRows.length !== rows.length || mirrorRows.some((row, k) => k && firstCell(row) !== firstCell(rows[k])))
        throw new Error(relative(root, mirror) + ' does not hold the messages of its file of legacy/semantic/ in the same order; nothing was split')
      mirrorParts = partsOf(mirrorRows, max)
    }
    console.log(`${relative(root, file)}: ${rows.length - 1} messages -> ${parts.length} parts` + (mirrorParts ? ' (and its file of syntax/train/)' : ''))
    files++; made += parts.length
    if (dry) continue
    parts.forEach((part, k) => writeFileSync(partName(file, k), closed(part, newline).join('')))
    unlinkSync(file)
    if (mirrorParts) { mirrorParts.forEach((part, k) => writeFileSync(partName(mirror, k), closed(part, newline).join(''))); unlinkSync(mirror) }
  }
  console.log(`${files} files over ${max} messages ${dry ? 'would be' : 'were'} split into ${made} parts. legacy/semantic/ ${dry ? 'would hold' : 'holds'} ${csvFiles(LAYERS.semantic).length + (dry ? made - files : 0)} files.`)
}

// syntax/train/general/ holds messages of the syntax layer only (public corpora, generated messages): it has no
// file in legacy/semantic/. The check keeps its files at most 100 messages and every text of syntax/train/ unique.
const GENERAL = join(LAYERS.syntactic, 'general')
function check() {
  const problems = [], seen = new Map()
  for (const file of csvFiles(LAYERS.syntactic)) for (const [k, text] of rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell).entries()) {
    if (seen.has(text)) problems.push(`${relative(root, file)}: message ${k + 1} repeats a message of ${seen.get(text)}`)
    else seen.set(text, relative(root, file))
  }
  const general = existsSync(GENERAL) ? csvFiles(GENERAL) : []
  for (const file of general) {
    const n = rawRows(readFileSync(file, 'utf8')).length - 1
    if (n > 100) problems.push(`${relative(root, file)}: ${n} messages, more than 100`)
  }
  for (const file of csvFiles(LAYERS.syntactic).filter(file => !file.startsWith(GENERAL + '/'))) {
    const source = join(LAYERS.semantic, relative(LAYERS.syntactic, file))
    if (!existsSync(source)) { problems.push(relative(root, file) + ': no file of legacy/semantic/ with this path'); continue }
    const here = rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell), there = rawRows(readFileSync(source, 'utf8')).slice(1).map(firstCell)
    if (here.length !== there.length) problems.push(`${relative(root, file)}: ${here.length} messages, its file of legacy/semantic/ has ${there.length}`)
    else { const at = here.findIndex((message, k) => message !== there[k]); if (at >= 0) problems.push(`${relative(root, file)}: message ${at + 1} differs from its file of legacy/semantic/`) }
  }
  // syntax/eval/nlu: held out, never trained on; no message of it may stand in the training layers
  const NLU = join(root, 'syntax/eval/nlu'), loose = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const nluFiles = existsSync(NLU) ? csvFiles(NLU) : [], trained = new Set([...seen.keys()].map(loose)), nluSeen = new Map()
  for (const file of csvFiles(LAYERS.semantic)) for (const text of rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell)) trained.add(loose(text))
  for (const file of nluFiles) {
    const texts = rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell)
    if (texts.length > 100) problems.push(`${relative(root, file)}: ${texts.length} messages, more than 100`)
    for (const [k, text] of texts.entries()) {
      if (nluSeen.has(text)) problems.push(`${relative(root, file)}: message ${k + 1} repeats a message of ${nluSeen.get(text)}`)
      else nluSeen.set(text, relative(root, file))
      if (trained.has(loose(text))) problems.push(`${relative(root, file)}: message ${k + 1} (held out) is also in syntax/train/ or legacy/semantic/`)
    }
  }
  // syntax/eval/real-turns: the 1,600 real turns of the official syntax benchmark
  const turnsFile = join(root, 'syntax/eval/real-turns/sample.jsonl')
  const turns = existsSync(turnsFile) ? readFileSync(turnsFile, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line).text) : []
  for (const [k, text] of turns.entries()) if (seen.has(text)) problems.push(`syntax/eval/real-turns/sample.jsonl: turn ${k + 1} (held out) is also in ${seen.get(text)}`)
  // semantic-goal: no input of the eval pool is an input of the training rows
  const inputs = dir => csvFiles(dir).flatMap(file => { const [h, ...rows] = parseCsv(readFileSync(file, 'utf8')); const at = h.indexOf('input'); return at < 0 ? [] : rows.filter(r => r.length > 1).map(r => [r[at].trim(), file]) })
  const sgTrain = new Map(inputs(SG.train)), sgEval = inputs(SG.eval)
  for (const [text, file] of sgEval) if (sgTrain.has(text)) problems.push(`${relative(root, file)}: an input (held out) is also an input of ${relative(root, sgTrain.get(text))}`)
  // semantic-goal/eval/fresh: texts that never reached any of our data, so no input is a syntax training message either
  for (const [text, file] of inputs(join(SG.eval, 'fresh'))) if (seen.has(text)) problems.push(`${relative(root, file)}: an input of the fresh pool is also in ${seen.get(text)}`)
  // corpus-annotations/eval: the official test splits of the annotated corpora, only texts that are no training text anywhere
  const CA = {train: join(root, 'corpus-annotations/train'), eval: join(root, 'corpus-annotations/eval')}
  const caTrained = new Set([...trained, ...inputs(CA.train).map(([t]) => loose(t)), ...[...sgTrain.keys()].map(loose)]), caEval = inputs(CA.eval)
  for (const [text, file] of caEval) if (caTrained.has(loose(text))) problems.push(`${relative(root, file)}: an input (held out) is also a training text: ${text.slice(0, 60)}`)
  // syntactic-chunk/eval: no request held out is a request of its training tables (compressed CSV, the column `text`)
  const chunkTexts = side => ['readings', 'names', 'settled'].map(d => join(root, 'syntactic-chunk', side, d)).filter(existsSync).flatMap(dir => readdirSync(dir).flatMap(name => {
    const [h, ...rows] = parseCsv(gunzipSync(readFileSync(join(dir, name))).toString()), at = h.indexOf('text')
    return rows.filter(r => r.length > 1).map(r => r[at])
  }))
  const chunkTrained = new Set(chunkTexts('train')), both = new Set(chunkTexts('eval').filter(text => chunkTrained.has(text)))
  for (const text of both) problems.push(`syntactic-chunk/eval: a request (held out) is also in syntactic-chunk/train: ${text.slice(0, 60)}`)
  // every folder named eval is one of those checked here: a new one must get its check
  const known = ['syntax/eval', 'semantic-goal/eval', 'corpus-annotations/eval', 'syntactic-chunk/eval'].map(dir => join(root, dir))
  for (const dir of evalDirs(root)) if (!known.includes(dir)) problems.push(`${relative(root, dir)}: a folder named eval that tools/layers.mjs does not check yet`)
  // legacy/ never reaches training (tools/eval-rule.mjs): it is the one folder of that name, at the top, outside every
  // training folder
  for (const dir of legacyDirs(root)) if (dir !== join(root, 'legacy')) problems.push(`${relative(root, dir)}: a folder named legacy other than the top-level legacy/ (legacy data is never training data)`)
  const done = csvFiles(LAYERS.syntactic).length - general.length, all = csvFiles(LAYERS.semantic).length
  for (const problem of problems) console.log(problem)
  console.log(`${done} of ${all} files of legacy/semantic/ have their file in syntax/train/. ${problems.length ? problems.length + ' problems.' : 'Every one mirrors its source: same path, same messages, same order.'}` +
    ` syntax/train/general/: ${general.length} files of the syntax layer only. ${seen.size} distinct messages in syntax/train/.` +
    ` Held out: syntax/eval/nlu ${nluSeen.size} messages in ${nluFiles.length} files, syntax/eval/real-turns ${turns.length} turns, semantic-goal/eval ${sgEval.length} rows (against ${sgTrain.size} training inputs), corpus-annotations/eval ${caEval.length} rows.`)
  if (problems.length) process.exit(1)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [command, ...rest] = process.argv.slice(2)
  const max = rest.includes('--max') ? Number(rest[rest.indexOf('--max') + 1]) : 100
  if (command === 'split' && max >= 1) split(max, rest.includes('--dry'))
  else if (command === 'check') check()
  else { console.error('Usage: node tools/layers.mjs split [--max 100] [--dry] | check'); process.exit(2) }
}
