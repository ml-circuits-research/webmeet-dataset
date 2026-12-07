// Writes the `links` column of the syntactic CSVs from the answers file of soplang-nlu strategies/links-column
// (the semantic role of every linking word of the row's circuit; format and values in
// soplang-nlu/eval-results/2026-12-06-links-column/README.md). Idempotent: run it again after new answers.
//   node tools/links-column/apply.mjs [--answers=<answers.jsonl>] [--all] [--check] [<folder or file under syntax/train/>...]
// A row's cell comes from the answers when they cover every linking word of its circuit; otherwise the cell it has
// is kept when it still fits the circuit (every key a linking-word wire of the row, every linking word once, values
// from the lists); otherwise it is empty. The column stands right after `accepted_by`. A file gets the column when
// one of its rows has a value (--all: every file). Only the `links` cell of a row is touched: the other cells keep
// their bytes. syntax/train/general/real-text-qa is left out: its exporter (tools/real-prose/export.mjs) writes the
// column itself on every export, from the same answers.
// --check: change nothing; report rows whose cell does not fit the circuit.
import {existsSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {readCsv, rawRows} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const {linksCell, loadAnswers, checkColumn, ANSWERS_FILE} = await import(pathToFileURL(join(nlu, 'strategies/links-column/core.mjs')))
const args = process.argv.slice(2), opt = n => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=')
const all = args.includes('--all'), check = args.includes('--check')
const answersFile = opt('answers') ?? ANSWERS_FILE
const answers = loadAnswers(existsSync(answersFile) ? readFileSync(answersFile, 'utf8').split('\n') : [])
const base = join(root, 'syntax/train'), skip = join(base, 'general/real-text-qa')
const targets = args.filter(a => !a.startsWith('--'))
const files = []
const walk = p => { if (p === skip) return; if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) walk(join(p, f)); else if (p.endsWith('.csv')) files.push(p) }
for (const t of targets.length ? targets : ['.']) walk(join(base, t))

// the raw cells of one CSV row (with their quotes), so that a cell can be put in without rewriting the others
const rawCells = row => { const cells = []; let at = 0, quoted = false, start = 0
  for (; at < row.length; at++) { const c = row[at]; if (c === '"') quoted = !quoted; else if (c === ',' && !quoted) { cells.push(row.slice(start, at)); start = at + 1 } }
  cells.push(row.slice(start)); return cells }
const csvCell = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
const stats = {files: files.length, changed: 0, rowsWithValue: 0, fromAnswers: 0, kept: 0, misfits: 0}
for (const f of files) {
  const content = readFileSync(f, 'utf8'), rows = rawRows(content)
  if (!rows.length) continue
  const end = r => /\r\n$/u.test(r) ? '\r\n' : r.endsWith('\n') ? '\n' : ''
  const header = readCsv(rows[0])[0], ti = header.indexOf('text'), si = header.indexOf('sop')
  if (ti < 0 || si < 0) continue
  let li = header.indexOf('links'); const had = li >= 0
  if (!had) li = header.includes('accepted_by') ? header.indexOf('accepted_by') + 1 : header.length
  let any = false
  const cells = rows.slice(1).map(row => {
    const parsed = readCsv(row)[0] ?? [], existing = had ? parsed[li] ?? '' : ''
    if (check) { if (existing) { const p = checkColumn(parsed[ti] ?? '', parsed[si] ?? '', existing); if (p.length) { stats.misfits++; console.log(`${f.slice(base.length + 1)}: ${p.join('; ')}`) } } return existing }
    const {cell, from} = linksCell(parsed[ti] ?? '', parsed[si] ?? '', answers, existing)
    if (cell) { any = true; stats.rowsWithValue++; from === 'answers' ? stats.fromAnswers++ : stats.kept++ }
    return cell
  })
  if (check || (!had && !any && !all)) continue
  const put = (row, value) => { const e = end(row), body = row.slice(0, row.length - e.length); if (!body) return row; const c = rawCells(body)
    while (c.length < li) c.push(""); if (had) c[li] = csvCell(value); else c.splice(li, 0, csvCell(value)); return c.join(',') + e }
  const next = [put(rows[0], 'links'), ...rows.slice(1).map((r, i) => put(r, cells[i]))].join('')
  if (next !== content) { writeFileSync(f, next); stats.changed++ }
}
console.log(JSON.stringify({answers: answers.size, ...stats}))
