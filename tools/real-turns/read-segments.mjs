// Read the real-text segments of the pool with one reader of soplang-nlu, so that labels can come from agreement
// between readers and from a judge's verdict on their circuits, not only from a writer.
//   node tools/real-turns/read-segments.mjs <brainvss|rvss|spacy> [i/count]
// Input: imported/_work/real-segments-v1/pool/<source>/NNNN.csv (n, text, ...), made by segments.mjs.
// Output: imported/_work/real-segments-v1/read/<reader>/<source>/NNNN.jsonl, one line per row: {n, text, sop, error}.
// sop is the reader's default single reading (null when it returned none). A file that is complete is skipped, so
// the command can be run again after a stop. i/count takes every count-th pool file, for parallel runs on CPU.
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const [name, shard = '0/1'] = process.argv.slice(2)
if (!['brainvss', 'rvss', 'spacy'].includes(name)) throw Error('Expected a reader: brainvss, rvss or spacy')
const [index, count] = shard.split('/').map(Number)
const trf = join(homedir(), 'models/sop-nlu-trf'), python = join(homedir(), 'nlp-venv/bin/python')
Object.assign(process.env, {CUDA_VISIBLE_DEVICES: '', OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1', MKL_NUM_THREADS: '1',
  SOP_STATIONS: 'webmeet-2026-11-27', SOP_NLU_BRAINVSS_READINGS: '1',
  SOP_NLU_BRAINVSS_MODEL: process.env.SOP_NLU_BRAINVSS_MODEL ?? join(nlu, '.local-data/brainvss/model/v11-ka-c9-slim'),
  SOP_NLU_RVSS_MODEL: process.env.SOP_NLU_RVSS_MODEL ?? join(nlu, '.local-data/rvss/model/vsa2k2hmm-d20-e8'),
  SOP_NLU_BRAINVSS_PYTHON: python, SOP_NLU_RVSS_PYTHON: python,
  SOP_NLU_SYNTAX_PYTHON: join(trf, 'python-trf-one'),
  SOP_NLU_SYNTAX_MODEL: join(trf, 'venv/lib/python3.12/site-packages/en_core_web_trf/en_core_web_trf-3.8.0')})
const {createReader} = await import(pathToFileURL(join(nlu, 'lib/index.mjs')))
const {readCsv} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const strategy = (await import(pathToFileURL(join(nlu, 'strategies', name, 'index.mjs'))))[name]
const pool = join(root, 'imported/_work/real-segments-v1/pool'), out = join(root, 'imported/_work/real-segments-v1/read', name)
const files = ['gsm8k', 'oasst2', 'wildchat'].flatMap(source => readdirSync(join(pool, source)).filter(f => f.endsWith('.csv')).sort().map(f => [source, f]))
let reader = null
for (const [k, [source, file]] of files.entries()) {
  if (k % count !== index) continue
  const [header, ...body] = readCsv(readFileSync(join(pool, source, file), 'utf8'))
  const rows = body.filter(r => r.length >= 2).map(r => ({n: Number(r[header.indexOf('n')]), text: r[header.indexOf('text')]}))
  const target = join(out, source, file.replace('.csv', '.jsonl'))
  if (existsSync(target) && readFileSync(target, 'utf8').split('\n').filter(Boolean).length === rows.length) continue
  const lines = []
  for (const {n, text} of rows) {
    reader ??= await createReader({strategy, device: 'cpu', timeoutMs: 120000})
    const {candidates, error} = await reader.propose(text)
    if (error && /timed out|worker exited/i.test(error)) { await reader.close(); reader = null }
    lines.push(JSON.stringify({n, text, sop: candidates[0]?.sop ?? null, error: error ?? null}))
  }
  mkdirSync(join(out, source), {recursive: true})
  writeFileSync(target, lines.join('\n') + '\n')
}
await reader?.close()
