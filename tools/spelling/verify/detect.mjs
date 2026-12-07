// Step 1: runs symbolic-spell (strategy trained-model, the most exact on webmeet-utterances) over every message text of
// syntax/train/ (found by text) and writes the messages whose cleanText differs. No language model.
//   node tools/spelling/verify/detect.mjs [--out tools/spelling/<date>-candidates.jsonl] [--workers 4]
import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {fork} from 'node:child_process'

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..')
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i]
const spellDir = resolve(named.spell ?? join(root, '../symbolic-spell'))

if (process.env.DETECT_WORKER) {
  const {createSpellChecker} = await import(join(spellDir, 'src/index.mjs'))
  const sp = await createSpellChecker({strategy: 'trained-model'})
  process.on('message', async texts => {
    const out = []
    for (const t of texts) {
      const r = await sp.check(t)
      if (r.cleanText !== t) out.push({old: t, proposed: r.cleanText, corrections: r.corrections.map(c => [c.original, c.replacement, c.op])})
    }
    await sp.close?.(); process.send({out}, () => process.exit(0))
  })
  process.send({ready: true})
} else {
  const files = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : n.endsWith('.csv') ? [p] : [] })
  const firstCells = text => {   // the first cell of every record
    const out = []; let row = 0, cell = '', q = false, col = 0
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (q) { if (c === '"') { if (text[i + 1] === '"') { if (col === 0) cell += '"'; i++ } else q = false } else if (col === 0) cell += c }
      else if (c === '"') q = true
      else if (c === ',') { if (col === 0) out.push(cell); col++ }
      else if (c === '\n') { if (col === 0) out.push(cell.replace(/\r$/u, '')); col = 0; cell = ''; row++ }
      else if (col === 0) cell += c
    }
    return out.slice(1)
  }
  const texts = [...new Set(files(join(root, 'syntax/train')).flatMap(f => firstCells(readFileSync(f, 'utf8'))))]
  const W = Number(named.workers ?? 4)
  const parts = await Promise.all(Array.from({length: W}, (_, k) => new Promise(done => {
    const child = fork(fileURLToPath(import.meta.url), args, {env: {...process.env, DETECT_WORKER: '1'}})
    child.on('message', m => m.ready ? child.send(texts.filter((_, i) => i % W === k)) : done(m.out))
  })))
  const out = parts.flat()
  const file = resolve(named.out ?? join(here, '..', `${new Date().toISOString().slice(0, 10)}-candidates.jsonl`))
  writeFileSync(file, out.map(x => JSON.stringify(x)).join('\n') + '\n')
  console.log(JSON.stringify({texts: texts.length, candidates: out.length, file}))
}
