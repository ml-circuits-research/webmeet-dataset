// Chooses the messages of the public corpora extracted by extract.py and writes them as dataset files:
//   node tools/nlu-import/select.mjs heldout  [--seed nlu-2026-11-29] [--dry]   -> syntax/eval/nlu/<source>/NNNN.csv (held out, never trained on)
//   node tools/nlu-import/select.mjs training [--seed nlu-2026-11-29] [--dry] [--only a,b] -> syntax/train/general/<folder>/NNNN.csv
// Reads imported/_work/extracted/<source>.jsonl ({text, split, group, domain, tag}). No language model.
//
// Every message must be new: its normalised text (lower case, letters and digits only) is not in syntax/train/ or
// legacy/ (nor, for training, in syntax/eval/nlu/), nor already chosen. A message the symbolic-spell checker (strategy
// trained-model, the one tools/spelling/verify/detect.mjs uses) would change is left out, as in the earlier general
// imports; a change that touches only a hesitation word (um, uh, er) is not a typo (tools/spelling/README.md). The left
// out messages and the checker's proposals go to tools/spelling/2026-11-29-import-candidates.jsonl, to be verified
// before any pair goes to symbolic-spell. Files hold at most 100 messages, columns text,sop,source,accepted_by, sop empty.
//
// Held out: rows come from the sources' test/dev splits first, are sampled evenly across domains (round robin over
// shuffled domain buckets) with at most a few rows per dialogue, and must stand alone (see standsAlone). Training:
// every message of the remaining sets that passes the filters, with the dialogues of held-out rows left out whole.
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, appendFileSync, rmSync} from 'node:fs'
import {join, dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {fork} from 'node:child_process'
import {createHash} from 'node:crypto'
import {rawRows, firstCell} from '../layers.mjs'

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..')
const work = join(root, 'imported/_work'), extracted = join(work, 'extracted'), cacheFile = join(work, 'spell-cache.jsonl')
const spellDir = resolve(root, '../symbolic-spell')
const HESITATION = new Set(['um', 'umm', 'uh', 'uhh', 'uhm', 'er', 'err', 'erm', 'hmm', 'hm', 'mm', 'ah', 'eh', 'ahh'])

// ---- spell worker -------------------------------------------------------------------------------------------------
if (process.env.SPELL_WORKER) {
  const {createSpellChecker} = await import(join(spellDir, 'src/index.mjs'))
  const sp = await createSpellChecker({strategy: 'trained-model'})
  process.on('message', async texts => {
    const out = []
    for (const t of texts) { const r = await sp.check(t); out.push({text: t, clean: r.cleanText, corrections: r.corrections.map(c => [c.original, c.replacement, c.op])}) }
    process.send({out})
  })
  process.on('disconnect', async () => { await sp.close?.(); process.exit(0) })
  process.send({ready: true})
} else await main()

async function main() {
  const args = process.argv.slice(2), named = {}, words = []
  for (let i = 0; i < args.length; i++) { if (args[i] === '--dry') named.dry = true; else if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i]; else words.push(args[i]) }
  const phase = words[0], seed = named.seed ?? 'nlu-2026-11-29', dry = Boolean(named.dry)
  if (!['heldout', 'training'].includes(phase)) { console.error('Usage: select.mjs heldout|training [--seed s] [--dry] [--only a,b]'); process.exit(2) }

  // ---- text helpers
  const norm = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const wordsOf = text => text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? []
  const foreignScript = /[Ѐ-ӿ֐-ۿऀ-෿฀-๿ᄀ-ᇿ぀-ヿ㐀-鿿가-힯]/u
  const ANSWER_START = new Set(['yes', 'yeah', 'yep', 'yup', 'yea', 'no', 'nope', 'nah', 'correct', 'exactly', 'right', 'sure', 'okay', 'ok', 'alright',
    'great', 'perfect', 'thanks', 'thank', 'cool', 'awesome', 'fine', 'sounds', "that's", 'thats', 'bye', 'goodbye', 'nevermind', 'hmm', 'oh', 'wow', 'excellent', 'good'])
  const CONTEXT_ONLY = /\b(instead|that one|this one|the other one|the (first|second|third|fourth|last|same|next|previous) one|either one|either of them|both of them|which one|that's all|that is all|that's it|nothing else|anything else|the same time|that time|that day|that place|that restaurant|that hotel|that flight|those ones|the earlier one|the later one)\b/iu
  const standsAlone = text => {
    const w = wordsOf(text), first = (w[0] ?? '').toLowerCase()
    if (w.length < 3) return false
    if (ANSWER_START.has(first) || /^that is\b/iu.test(text)) return false
    if (/^(how|what) about\b/iu.test(text) || /\bthen\W*$/iu.test(text)) return false                 // a counter-proposal or a follow-up
    if (/^(it'?s|that'?s|that|this) (ok|okay|fine|good|great|perfect|correct|right|works)\b/iu.test(text)) return false
    if (/\b(works for me|that works|works perfect(ly)?|works great|sounds good|sounds great)\b/iu.test(text)) return false
    if (CONTEXT_ONLY.test(text)) return false
    return true
  }
  const basicOk = (text, max) => text.length <= max && !foreignScript.test(text) && /\p{L}/u.test(text)

  // ---- seeded random
  const rand = key => parseInt(createHash('sha256').update(seed + '\0' + key).digest('hex').slice(0, 12), 16) / 2 ** 48
  const shuffle = (list, key) => list.map((x, i) => [rand(key + '\0' + i + '\0' + x.text), x]).sort((a, b) => a[0] - b[0]).map(p => p[1])

  // ---- known texts
  const walk = dir => !existsSync(dir) ? [] : readdirSync(dir).flatMap(entry => { const path = join(dir, entry); return statSync(path).isDirectory() ? walk(path) : path.endsWith('.csv') ? [path] : [] })
  const textsOf = dir => walk(dir).flatMap(file => rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell).filter(t => t.trim()))
  const known = new Set()
  for (const dir of ['syntax/train', 'legacy']) for (const t of textsOf(join(root, dir))) known.add(norm(t))
  const nluTexts = phase === 'training' ? textsOf(join(root, 'syntax/eval/nlu')) : []
  for (const t of nluTexts) known.add(norm(t))
  console.log(`known normalised texts: ${known.size} (nlu: ${nluTexts.length})`)

  // ---- spell check with a cache
  const cache = new Map()
  if (existsSync(cacheFile)) for (const line of readFileSync(cacheFile, 'utf8').split('\n')) if (line) { const v = JSON.parse(line); cache.set(v.text, v) }
  let workers = null
  const startWorkers = async () => {
    if (workers) return workers
    workers = await Promise.all(Array.from({length: Number(named.workers ?? 3)}, () => new Promise(done => {
      const child = fork(fileURLToPath(import.meta.url), [], {env: {...process.env, SPELL_WORKER: '1'}})
      child.once('message', () => done(child))
    })))
    return workers
  }
  const spell = async texts => {
    const todo = [...new Set(texts.filter(t => !cache.has(t)))]
    if (todo.length) {
      const ws = await startWorkers()
      const parts = ws.map((_, k) => todo.filter((_, i) => i % ws.length === k))
      const results = await Promise.all(ws.map((w, k) => new Promise(done => { w.once('message', m => done(m.out)); w.send(parts[k]) })))
      const lines = []
      for (const v of results.flat()) { cache.set(v.text, v); lines.push(JSON.stringify(v)) }
      appendFileSync(cacheFile, lines.join('\n') + '\n')
    }
  }
  const typo = text => { const v = cache.get(text); return v.clean !== text && v.corrections.some(([original]) => !HESITATION.has(String(original).toLowerCase())) }
  const candidates = []

  // ---- read a source
  const load = name => readFileSync(join(extracted, name + '.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))

  // Round robin over domain buckets of shuffled rows: an even spread across domains.
  const roundRobin = (rows, key) => {
    const buckets = new Map()
    for (const r of shuffle(rows, key)) { if (!buckets.has(r.domain)) buckets.set(r.domain, []); buckets.get(r.domain).push(r) }
    const lists = shuffle([...buckets.entries()].map(([domain, list]) => ({text: domain, list})), key + 'domains').map(b => b.list)
    const out = []
    for (let i = 0; lists.some(l => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i])
    return out
  }

  // Walks rows in order and keeps those that pass, spell-checking in chunks, until `quota` (Infinity: all).
  const chosen = new Set()
  const take = async (ordered, {quota = Infinity, groupCap = Infinity, pass = () => true, label}) => {
    const kept = [], perGroup = new Map(), counts = {seen: 0, filtered: 0, known: 0, duplicate: 0, group: 0, typo: 0}
    for (let i = 0; i < ordered.length && kept.length < quota; i += 4000) {
      const chunk = []
      for (const r of ordered.slice(i, i + 4000)) {
        counts.seen++
        const k = norm(r.text)
        if (!pass(r)) { counts.filtered++; continue }
        if (known.has(k)) { counts.known++; continue }
        chunk.push(r)
      }
      await spell(chunk.map(r => r.text))
      for (const r of chunk) {
        if (kept.length >= quota) break
        const k = norm(r.text)
        if (known.has(k) || chosen.has(k)) { counts.duplicate++; continue }
        if ((perGroup.get(r.group) ?? 0) >= groupCap) { counts.group++; continue }
        if (typo(r.text)) { counts.typo++; chosen.add(k); candidates.push({old: r.text, proposed: cache.get(r.text).clean, corrections: cache.get(r.text).corrections, source: label}); continue }
        chosen.add(k); perGroup.set(r.group, (perGroup.get(r.group) ?? 0) + 1); kept.push(r)
      }
    }
    console.log(`${label}: kept ${kept.length}${quota < Infinity ? ' of ' + quota : ''}`, JSON.stringify(counts))
    return {kept, counts}
  }

  // ---- write files
  const quote = cell => /[",\n\r]/u.test(cell) ? '"' + cell.replaceAll('"', '""') + '"' : cell
  const report = {}
  const write = (dir, tag, rows) => {
    if (!dry) {
      if (existsSync(dir)) for (const f of readdirSync(dir)) if (/^\d{4}\.csv$/u.test(f)) rmSync(join(dir, f))
      mkdirSync(dir, {recursive: true})
      for (let i = 0, n = 1; i < rows.length; i += 100, n++)
        writeFileSync(join(dir, String(n).padStart(4, '0') + '.csv'), 'text,sop,source,accepted_by\n' + rows.slice(i, i + 100).map(r => [quote(r.text), '', quote(tag), ''].join(',')).join('\n') + '\n')
    }
    report[dir.slice(root.length + 1)] = {messages: rows.length, files: Math.ceil(rows.length / 100), domains: new Set(rows.map(r => r.domain)).size}
  }
  const tally = rows => rows.reduce((m, r) => (m[r.split || '-'] = (m[r.split || '-'] ?? 0) + 1, m), {})

  if (phase === 'heldout') {
    const max = 300, ok = r => basicOk(r.text, max) && standsAlone(r.text)
    const split = (rows, ...names) => rows.filter(r => names.includes(r.split))
    const plan = []
    // MTOP's licence (CC BY-SA 4.0, mtop/LICENSE.txt in mtop.zip) allows it: MASSIVE 4,000, PRESTO 3,000, MTOP 2,000.
    const massive = load('massive')
    plan.push(['massive', 'massive', async () => {
      const first = await take(roundRobin(split(massive, 'test', 'dev'), 'massive-a'), {quota: 4000, pass: ok, label: 'massive test+dev'})
      const rest = await take(roundRobin(split(massive, 'train'), 'massive-b'), {quota: 4000 - first.kept.length, pass: ok, label: 'massive train'})
      return [...first.kept, ...rest.kept]
    }])
    const presto = load('presto').filter(r => r.split === 'test' && !r.tag.startsWith('code-mixing'))
    plan.push(['presto', 'presto', async () => {
      const a = await take(roundRobin(presto.filter(r => r.tag.startsWith('within-turn-correction')), 'presto-a'), {quota: 300, pass: ok, label: 'presto within-turn corrections'})
      const b = await take(roundRobin(presto.filter(r => r.tag.startsWith('disfluency')), 'presto-b'), {quota: 300, pass: ok, label: 'presto disfluencies'})
      const c = await take(roundRobin(presto.filter(r => !/^(within-turn-correction|disfluency)/u.test(r.tag)), 'presto-c'), {quota: 3000 - a.kept.length - b.kept.length, pass: ok, label: 'presto other'})
      return [...a.kept, ...b.kept, ...c.kept]
    }])
    const smcal = load('smcalflow')
    plan.push(['smcalflow', 'smcalflow', async () => (await take(roundRobin(split(smcal, 'valid'), 'smcal'), {quota: 2500, groupCap: 2, pass: ok, label: 'smcalflow valid'})).kept])
    const mtop = load('mtop')
    plan.push(['mtop', 'mtop', async () => {
      const a = await take(roundRobin(split(mtop, 'test'), 'mtop-a'), {quota: 2000, pass: ok, label: 'mtop test'})
      const b = await take(roundRobin(split(mtop, 'eval'), 'mtop-b'), {quota: 2000 - a.kept.length, pass: ok, label: 'mtop eval'})
      return [...a.kept, ...b.kept]
    }])
    const mb = load('magicbrush')
    plan.push(['magicbrush', 'magicbrush', async () => {
      const a = await take(roundRobin(split(mb, 'test', 'dev'), 'mb-a'), {quota: 1500, pass: ok, label: 'magicbrush test+dev'})
      const b = await take(roundRobin(split(mb, 'train'), 'mb-b'), {quota: 1500 - a.kept.length, pass: ok, label: 'magicbrush train'})
      return [...a.kept, ...b.kept]
    }])
    const banking = load('banking77')
    plan.push(['banking77', 'banking77', async () => (await take(roundRobin(split(banking, 'test'), 'banking'), {quota: 1500, pass: ok, label: 'banking77 test'})).kept])
    const nv = load('nvbench')
    plan.push(['nvbench', 'nvbench', async () => (await take(roundRobin(nv, 'nvbench'), {quota: 1000, groupCap: 1, pass: ok, label: 'nvbench'})).kept])
    const tm = load('taskmaster').filter(r => r.tag === 'tm1-self')
    plan.push(['taskmaster-1', 'taskmaster-1', async () => (await take(roundRobin(tm, 'tm1'), {quota: 500, groupCap: 1, pass: r => ok(r) && wordsOf(r.text).length >= 5, label: 'taskmaster-1 self-dialogs'})).kept])

    for (const [folder, tag, run] of plan) {
      const rows = shuffle(await run(), 'order-' + folder)
      write(join(root, 'syntax/eval/nlu', folder), tag, rows)
      report['syntax/eval/nlu/' + folder].splits = tally(rows)
    }
  } else {
    const max = 600, ok = r => basicOk(r.text, max) && wordsOf(r.text).length >= 3
    // dialogues (groups) that hold a held-out message are left out whole
    const heldNorm = new Set(nluTexts.map(norm))
    const withoutHeld = rows => { const g = new Set(rows.filter(r => heldNorm.has(norm(r.text))).map(r => r.group)); return rows.filter(r => !g.has(r.group)) }
    const genOk = (() => {   // quality filter for the generated messages
      const shapes = new Set(), openings = new Map()
      return r => {
        if (!ok(r) && !(basicOk(r.text, max) && wordsOf(r.text).length === 2)) return false
        if (/-(batch\d+|deduped|unique)\.txt$/u.test(r.tag)) return false               // intermediate files of a job that ran out of time
        if (/^\s*(\d+[.)]|[-*•#>]|`)/u.test(r.text) || /^["'“].*["'”]$/u.test(r.text)) return false   // list markers, code, quoted lines
        if (wordsOf(r.text).length > 60) return false
        const shape = r.text.replace(/\b[A-Z][\p{L}]*/gu, 'X').replace(/\d+/gu, '0').toLowerCase()
        if (shapes.has(shape)) return false                                        // the same frame with other names or numbers
        const opening = r.domain + ':' + wordsOf(r.text).slice(0, 4).join(' ').toLowerCase()
        if ((openings.get(opening) ?? 0) >= 25) return false                       // a template used too often
        shapes.add(shape); openings.set(opening, (openings.get(opening) ?? 0) + 1)
        return true
      }
    })()
    const plan = [
      // the corpora of the first imports, now in full
      ['clinc150', 'clinc150', () => load('clinc150'), ok],
      ['sgd', 'sgd', () => load('sgd'), ok],
      ['snips-nlu-benchmark', 'snips-nlu-benchmark', () => load('snips').filter(r => r.tag === 'nlu-benchmark'), ok],
      ['snips-built-in-intents', 'snips-built-in-intents', () => load('snips').filter(r => r.tag === 'built-in-intents'), ok],
      ['generated-mistral-2026-11-28', 'generated-mistral-2026-11-28', () => load('generated'), r => genOk(r)],
      // new corpora
      ['presto', 'presto', () => load('presto').filter(r => ['train', 'dev'].includes(r.split) && !r.tag.startsWith('code-mixing')), ok],
      ['smcalflow', 'smcalflow', () => load('smcalflow').filter(r => r.split === 'train'), ok],
      ['magicbrush', 'magicbrush', () => withoutHeld(load('magicbrush')), ok],
      ['taskmaster', 'taskmaster', () => withoutHeld(load('taskmaster')), ok],
      ['multiwoz', 'multiwoz', () => load('multiwoz'), ok],
      ['treedst', 'treedst', () => load('treedst'), ok],
      ['topv2', 'topv2', () => load('topv2'), ok],
      ['fb-multilingual-2019', 'fb-multilingual-2019', () => load('fb-multilingual'), ok],
      ['nlupp', 'nlupp', () => load('nlupp'), ok],
    ]
    const only = named.only ? new Set(named.only.split(',')) : null
    for (const [folder, tag, rows, pass] of plan) {
      if (only && !only.has(folder)) continue
      const dir = join(root, 'syntax/train/general', folder)
      const ordered = roundRobin(rows(), 'train-' + folder)
      const {kept, counts} = await take(ordered, {pass, label: folder})
      // an existing folder (first import) keeps its files; the new messages continue its numbering
      const existing = existsSync(dir) ? readdirSync(dir).filter(f => /^\d{4}\.csv$/u.test(f)).map(f => Number(f.slice(0, 4))) : []
      const rowsOut = shuffle(kept, 'order-' + folder)
      if (existing.length) {
        let next = Math.max(...existing) + 1
        if (!dry) for (let i = 0; i < rowsOut.length; i += 100, next++)
          writeFileSync(join(dir, String(next).padStart(4, '0') + '.csv'), 'text,sop,source,accepted_by\n' + rowsOut.slice(i, i + 100).map(r => [quote(r.text), '', quote(tag), ''].join(',')).join('\n') + '\n')
        report['syntax/train/general/' + folder] = {added: rowsOut.length, files: Math.ceil(rowsOut.length / 100), appendedAfter: Math.max(...existing), counts}
      } else { write(dir, tag, rowsOut); report['syntax/train/general/' + folder].counts = counts }
      for (const r of kept) known.add(norm(r.text))
    }
  }

  workers?.forEach(w => w.disconnect())
  const candFile = join(root, 'tools/spelling/2026-11-29-import-candidates.jsonl')
  if (!dry && candidates.length) {
    const seen = new Set(existsSync(candFile) ? readFileSync(candFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).old) : [])
    const fresh = candidates.filter(c => !seen.has(c.old))
    if (fresh.length) appendFileSync(candFile, fresh.map(c => JSON.stringify(c)).join('\n') + '\n')
  }
  const out = join(work, `select-${phase}${named.only ? '-' + named.only.replaceAll(',', '+') : ''}.json`)
  writeFileSync(out, JSON.stringify({phase, seed, dry, spellCandidates: candidates.length, report}, null, 1))
  console.log(JSON.stringify(report, null, 1))
}
