// Step 2: a language model verifies the candidates through the Mistral `vibe` CLI (headless), K files at a time.
//   node tools/spelling/verify/verify.mjs [--date 2026-11-28] [--parallel 4] [--model mistral-large-4-0] [--work DIR] [--rows 300]
// Takes the candidates of <date>-unverified.jsonl (written by build.mjs) in files of at most --rows rows
// ({n, original, proposed}), asks the model (prompt-candidates.txt) to write per row the original with only its spelling
// fixed, or "no typo", checks that every row is answered (two more tries with the list of missing rows), and appends
// the answers to <date>-model-answers.jsonl ({old, proposed, final}). Run build.mjs afterwards.
import {spawn} from 'node:child_process'
import {readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, copyFileSync, mkdtempSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'

const here = dirname(fileURLToPath(import.meta.url)), OUT = join(here, '..')
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i]
const date = named.date ?? '2026-11-28', K = Number(named.parallel ?? 4), model = named.model ?? 'mistral-large-4-0', size = Number(named.rows ?? 300)
const work = resolve(named.work ?? mkdtempSync(join(tmpdir(), 'spelling-verify-')))
const readJsonl = f => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)) : []
const answersFile = join(OUT, `${date}-model-answers.jsonl`)
const done = new Set(readJsonl(answersFile).map(a => a.old))
const todo = readJsonl(join(OUT, `${date}-unverified.jsonl`)).filter(c => !done.has(c.old))

function answersOf(dir) {
  const got = new Map()
  if (existsSync(join(dir, 'answers.jsonl'))) for (const l of readFileSync(join(dir, 'answers.jsonl'), 'utf8').split('\n')) {
    try { const a = JSON.parse(l); if (typeof a.n === 'number' && typeof a.final === 'string') got.set(a.n, a.final) } catch {}
  }
  return got
}
function vibe(dir, attempt, missing) {
  const out = join(dir, `log.${attempt}`); mkdirSync(out, {recursive: true})
  let prompt = readFileSync(join(here, 'prompt-candidates.txt'), 'utf8')
  if (missing.length && attempt > 1) prompt += `\n\nanswers.jsonl already exists but these rows have no valid line: n = ${missing.join(', ')}.\nAppend their lines (decide each as above); keep the valid lines.`
  writeFileSync(join(out, 'prompt.txt'), prompt)
  const argv = ['--workdir', dir, '--prompt-file', join(out, 'prompt.txt'), '--model', model, '--auto-approve', '--trust', '--output', 'json',
    '--output-dir', out, '--max-turns', '60', '--time-limit', '1800']
  return new Promise(finish => {
    const child = spawn('vibe', argv, {stdio: ['ignore', 'pipe', 'pipe']}); let o = '', e = ''
    child.stdout.on('data', d => o += d); child.stderr.on('data', d => e += d)
    child.on('error', err => finish({code: -1, err: String(err)}))
    child.on('exit', code => { writeFileSync(join(out, 'vibe.out'), o); writeFileSync(join(out, 'vibe.err'), e); finish({code, err: e.slice(-300)}) })
  })
}
async function job(dir, rows) {
  let got = answersOf(dir), missing = rows.filter(r => !got.has(r.n)).map(r => r.n), last
  for (let attempt = 1; attempt <= 3 && missing.length; attempt++) {
    last = await vibe(dir, attempt, missing)
    got = answersOf(dir); missing = rows.filter(r => !got.has(r.n)).map(r => r.n)
    if (/budget exhausted/iu.test(last.err ?? '')) { stop = true; break }
  }
  const lines = rows.filter(r => got.has(r.n)).map(r => JSON.stringify({old: r.original, proposed: r.proposed, final: got.get(r.n)}))
  if (lines.length) appendFileSync(answersFile, lines.join('\n') + '\n')
  console.log(`${new Date().toISOString()} ${dir} ${got.size}/${rows.length}${missing.length ? ' incomplete' + (stop ? ' (vibe budget exhausted)' : '') : ''}`)
}
let stop = false
const queue = []
for (let b = 0; b * size < todo.length; b++) {
  const dir = join(work, `c${String(b + 1).padStart(3, '0')}`); mkdirSync(dir, {recursive: true})
  const rows = todo.slice(b * size, (b + 1) * size).map((c, k) => ({n: k + 1, original: c.old, proposed: c.proposed}))
  writeFileSync(join(dir, 'rows.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n')
  queue.push([dir, rows])
}
console.log(JSON.stringify({todo: todo.length, files: queue.length, work}))
await Promise.all(Array.from({length: K}, async () => { while (queue.length && !stop) await job(...queue.shift()) }))
