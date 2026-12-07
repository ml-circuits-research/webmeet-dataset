// Appends the circuits kept by the soplang-nlu qa-formaliser label pipeline to
// syntax/train/general/real-segments/qa-pipeline/ (rows text, sop, source, accepted_by; 100 rows a file) with a
// provenance line per row in qa-pipeline/sources.jsonl. Rows already there are kept in their order; a text already
// in the folder is not added again.
//   node tools/real-turns/export-qa-pipeline.mjs <pipeline-*.jsonl> --written-by qa-formaliser-<commit> --engines <n>
// accepted_by: unanimous-<n> (every engine gave the same answer on every item) or repaired-2 (two engines agreed on
// the repair of every disputed item). Input rows come from tools/real-turns/new-sources.mjs (source, source_id,
// segment, licence) and soplang-nlu strategies/qa-formaliser/run-pipeline.mjs (status, sop).
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {validateSyntax} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
const {readCsv, writeCsv} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const args = process.argv.slice(2), named = {}, files = []
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i]; else files.push(args[i])
if (!files.length || !named['written-by'] || !named.engines) { console.error('usage: export-qa-pipeline.mjs <pipeline.jsonl> --written-by qa-formaliser-<commit> --engines <n>'); process.exit(2) }
const out = join(root, 'syntax/train/general/real-segments/qa-pipeline')
mkdirSync(out, {recursive: true})
const existing = []
for (const f of readdirSync(out).filter(f => /^\d{4}\.csv$/u.test(f)).sort()) existing.push(...readCsv(readFileSync(join(out, f), 'utf8')).slice(1).filter(r => r.length >= 4))
const provFile = join(out, 'sources.jsonl'), prov = existsSync(provFile) ? readFileSync(provFile, 'utf8').split('\n').filter(Boolean) : []
const have = new Set(existing.map(r => r[0]))
const added = []
for (const r of files.flatMap(f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)))) {
  if (r.status === 'dropped' || !r.sop || have.has(r.text)) continue
  if (!validateSyntax(r.text, r.sop).valid) throw Error('invalid circuit for ' + r.id)
  have.add(r.text)
  added.push({row: [r.text, r.sop, named['written-by'], r.status === 'unanimous' ? `unanimous-${named.engines}` : 'repaired-2'], r})
}
const all = [...existing, ...added.map(a => a.row)]
for (let i = 0, k = 1; i < all.length; i += 100, k++) writeFileSync(join(out, String(k).padStart(4, '0') + '.csv'), writeCsv(['text', 'sop', 'source', 'accepted_by'], all.slice(i, i + 100)))
added.forEach((a, j) => {
  const n = existing.length + j, file = String(Math.floor(n / 100) + 1).padStart(4, '0')
  prov.push(JSON.stringify({row: `qa-pipeline/${file}.csv#${n % 100 + 1}`, sha256: createHash('sha256').update(a.r.text).digest('hex'), source: a.r.source, source_id: a.r.source_id,
    segment: a.r.segment, licence: a.r.licence, licence_url: a.r.licence_url, url: a.r.url, accepted_by: a.row[3]}))
})
writeFileSync(provFile, prov.join('\n') + '\n')
console.log(`${existing.length} rows kept, ${added.length} appended: ${added.filter(a => a.row[3].startsWith('unanimous')).length} unanimous, ${added.filter(a => a.row[3] === 'repaired-2').length} repaired`)
