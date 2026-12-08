// Writes the two text sets the corpus-annotations builders exclude by (one normal form per line: NFKC, lower case,
// letters and digits only, single spaces), into imported/_work/corpus-annotations/:
//   held-out.txt  every held-out text: soplang-nlu lib/dataset-paths.mjs heldOutTexts() (every folder named eval of the
//                 dataset, this layer's own eval/ included, and the evaluation sets of soplang-nlu's run folders), with
//                 each message of a context cell on its own
//   trained.txt   every training text: syntax/train/ messages, semantic-goal/train/ inputs and context messages,
//                 legacy/semantic/ messages (an eval row of corpus-annotations must be none of these)
//   node tools/corpus-annotations/texts.mjs
import {existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseCsv} from '../layers.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const {heldOutTexts} = await import(join(root, '../soplang-nlu/lib/dataset-paths.mjs'))
const out = join(root, 'imported/_work/corpus-annotations')
mkdirSync(out, {recursive: true})
export const loose = t => String(t).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const messages = c => String(c ?? '').split(/\n[ \t]*\n/u).map(m => m.trim().replace(/^(system|response):\s*/iu, '')).filter(Boolean)
const csvFiles = d => !existsSync(d) ? [] : readdirSync(d).sort().flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? csvFiles(p) : f.endsWith('.csv') ? [p] : [] })

const held = new Set()
for (const t of heldOutTexts()) for (const m of [t, ...messages(t)]) { const k = loose(m); if (k) held.add(k) }
writeFileSync(join(out, 'held-out.txt'), [...held].join('\n') + '\n')

const trained = new Set()
const add = t => { const k = loose(t); if (k) trained.add(k) }
for (const dir of ['syntax/train', 'legacy/semantic']) for (const f of csvFiles(join(root, dir))) {
  const [h, ...rows] = parseCsv(readFileSync(f, 'utf8')); const i = Math.max(0, h.indexOf('text'))
  for (const r of rows) if (r[i]) add(r[i])
}
for (const f of csvFiles(join(root, 'semantic-goal/train'))) {
  const [h, ...rows] = parseCsv(readFileSync(f, 'utf8')); const ii = h.indexOf('input'), ci = h.indexOf('context')
  for (const r of rows) { if (r[ii]) add(r[ii]); if (ci >= 0) for (const m of messages(r[ci])) add(m) }
}
writeFileSync(join(out, 'trained.txt'), [...trained].join('\n') + '\n')
console.log(`held-out ${held.size}, trained ${trained.size} normal forms -> ${out}`)
