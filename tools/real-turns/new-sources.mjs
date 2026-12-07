// New real-text sources for the qa-formaliser label pipeline (2026-12-05): Anthropic HH-RLHF (helpful-base, MIT),
// NVIDIA HelpSteer2 (CC-BY-4.0) and FineWeb-Edu (sample-10BT, ODC-BY). Reads the pinned downloads (JSON only, no
// dataset code), cuts each turn or document into pieces with the library cutter (readerInput(text, {segments: true})
// of soplang-nlu/lib/syntax.mjs, as tools/real-turns/segments.mjs), screens them, drops every piece that matches an
// evaluation or benchmark text or a text already labelled in syntax/train/, and draws a sample stratified by length.
//   node tools/real-turns/new-sources.mjs --data <download folder> --out <rows.jsonl> [--total 500] [--seed qa-pipeline-1]
//        [--weights 15,25,35,25 (shares of 1-10 / 11-20 / 21-40 / 41+ words)] [--exclude <rows.jsonl,...> (texts already drawn)]
// Downloads (outside the repos, /home/salboaie/work/sopworlds/local-llm/data/qa-pipeline/):
//   hh-rlhf/helpful-base-train.jsonl.gz  https://huggingface.co/datasets/Anthropic/hh-rlhf  rev 09be8c5bbc57cb3887f3a9732ad6aa7ec602a1fa
//   helpsteer2/train.jsonl.gz            https://huggingface.co/datasets/nvidia/HelpSteer2  rev 990b2711a36180dd19d9c94b8627844866f8982a
//   fineweb-edu/rows-<offset>.json       https://datasets-server.huggingface.co/rows?dataset=HuggingFaceFW/fineweb-edu&config=sample-10BT&split=train&offset=<offset>&length=100
// Output rows: {id, text, source, source_id, turn, segment, words, bucket, licence, licence_url, url}.
// Held out, by text: webmeet-dataset syntax/eval/nlu/ and syntax/train/ (all labelled texts), soplang-nlu tests/benchmark/,
// eval-results/2026-11-30-official-1, 2026-12-04-official-2, 2026-12-04-official-3, 2026-12-03-public-prompts,
// 2026-12-04-real-segments-dev, the v11 brainVSS dev and fresh-f lists. A piece is dropped when its letters-and-digits
// form equals a held-out text, sentence or line, or when it shares any run of 8 words with a held-out file.
import {createHash} from 'node:crypto'
import {existsSync, readFileSync, readdirSync, writeFileSync, statSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {readerInput, wordsOf} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
const {readCsv} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i += 2) named[args[i].slice(2)] = args[i + 1]
const data = named.data, outFile = named.out, total = Number(named.total ?? 500), seed = named.seed ?? 'qa-pipeline-1'
const weights = (named.weights ?? '15,25,35,25').split(',').map(Number)
if (!data || !outFile) { console.error('usage: new-sources.mjs --data <folder> --out <rows.jsonl> [--total 500]'); process.exit(2) }
const BUCKETS = ['1-10', '11-20', '21-40', '41+'], bucketOf = n => n <= 10 ? '1-10' : n <= 20 ? '11-20' : n <= 40 ? '21-40' : '41+'
const LICENCE = {
  'hh-rlhf': ['MIT', 'https://opensource.org/license/mit', 'https://huggingface.co/datasets/Anthropic/hh-rlhf'],
  helpsteer2: ['CC-BY-4.0', 'https://creativecommons.org/licenses/by/4.0/', 'https://huggingface.co/datasets/nvidia/HelpSteer2'],
  'fineweb-edu': ['ODC-BY-1.0', 'https://opendatacommons.org/licenses/by/1-0/', 'https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu'],
}
const gz = file => gunzipSync(readFileSync(file)).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))

// ---------- turns ----------
const turns = []  // {source, source_id, text}
{
  gz(join(data, 'hh-rlhf/helpful-base-train.jsonl.gz')).forEach((r, i) => {
    const human = r.chosen.split(/\n\nHuman: /u).slice(1).map(t => t.split(/\n\nAssistant:/u)[0].trim())
    human.forEach((t, k) => turns.push({source: 'hh-rlhf', source_id: `helpful-base/train/${i}/human-${k}`, text: t}))
  })
  const seen = new Set()
  gz(join(data, 'helpsteer2/train.jsonl.gz')).forEach((r, i) => {
    const first = r.prompt.split('<extra_id_1>')[0].trim()
    if (seen.has(first)) return
    seen.add(first); turns.push({source: 'helpsteer2', source_id: `train/${i}/prompt`, text: first})
  })
  for (const f of readdirSync(join(data, 'fineweb-edu')).filter(f => f.endsWith('.json')).sort())
    for (const {row} of JSON.parse(readFileSync(join(data, 'fineweb-edu', f), 'utf8')).rows) turns.push({source: 'fineweb-edu', source_id: row.id, text: row.text, url: row.url})
}

// ---------- pieces, screened ----------
const screen = t => {
  if (/[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/|www\.|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/iu.test(t)) return 'contact or link'
  const letters = t.match(/\p{L}/gu) ?? [], ascii = t.match(/[A-Za-z]/gu) ?? []
  if (letters.length < 4 || ascii.length / letters.length < 0.97) return 'not English letters'
  if (/<extra_id|\b(Human|Assistant):/u.test(t)) return 'dialogue marker'
  return null
}
const pieces = [], left = {'contact or link': 0, 'not English letters': 0, 'dialogue marker': 0, literal: 0, short: 0, long: 0, duplicate: 0}
{
  const seen = new Set()
  for (const t of turns) {
    const {segments} = readerInput(t.text, {segments: true})
    const parts = segments.length ? segments : [{start: 0, body: 0, end: t.text.length, literal: false}]
    parts.forEach((p, k) => {
      const content = t.text.slice(p.body, p.end).trim(), count = wordsOf(content).length
      if (p.literal) return left.literal++
      if (count < 2) return left.short++
      if (count > 120) return left.long++
      const why = screen(content)
      if (why) return left[why]++
      if (seen.has(content)) return left.duplicate++
      seen.add(content)
      pieces.push({text: content, source: t.source, source_id: t.source_id, segment: k, words: count, bucket: bucketOf(count), url: t.url})
    })
  }
}

// ---------- held out ----------
const loose = text => String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const grams = l => { const w = l.split(' ').filter(Boolean), g = []; for (let i = 0; i + 8 <= w.length; i++) g.push(w.slice(i, i + 8).join(' ')); return g }
const whole = new Map(), byGram = new Map()
for (const p of pieces) {
  p.loose = loose(p.text)
  ;(whole.get(p.loose) ?? whole.set(p.loose, []).get(p.loose)).push(p)
  for (const g of grams(p.loose)) (byGram.get(g) ?? byGram.set(g, []).get(g)).push(p)
}
const hit = (p, why) => { p.held ??= why }
function scanText(value) {
  // a held-out text: whole, by sentence and by line, and every run of 8 words
  for (const s of [value, ...value.split(/(?<=[.!?])\s+|\n+/u)]) { const l = loose(s); if (whole.has(l)) for (const p of whole.get(l)) hit(p, 'equals a held-out text') }
  for (const g of grams(loose(value))) if (byGram.has(g)) for (const p of byGram.get(g)) hit(p, 'shares 8 words with a held-out text')
}
function scanValue(v) { if (typeof v === 'string') { if (v.length > 3) scanText(v) } else if (v && typeof v === 'object') for (const x of Object.values(v)) scanValue(x) }
function scanFile(file) {
  if (statSync(file).size > 400e6) throw Error('held-out file too large to scan: ' + file)
  let content = readFileSync(file)
  if (file.endsWith('.gz')) content = gunzipSync(content)
  content = content.toString('utf8')
  if (/\.jsonl(\.gz)?$/u.test(file)) { for (const l of content.split('\n')) { if (!l.trim()) continue; try { scanValue(JSON.parse(l)) } catch { scanText(l) } } return }
  if (/\.json(\.gz)?$/u.test(file)) { try { scanValue(JSON.parse(content)) } catch { scanText(content) } return }
  if (/\.csv(\.pending)?$/u.test(file)) { try { for (const r of readCsv(content)) for (const c of r) if (c && c.length > 3) scanText(c) } catch { scanText(content) } return }
  if (/\.(txt|md|tsv)$/u.test(file)) scanText(content)
}
const walk = dir => existsSync(dir) ? readdirSync(dir, {recursive: true}).map(String).map(f => join(dir, f)).filter(f => statSync(f).isFile()) : []
const heldDirs = [join(root, 'syntax/eval/nlu'), join(root, 'syntax/train'), join(nlu, 'tests/benchmark'),
  ...['2026-11-30-official-1', '2026-12-04-official-2', '2026-12-04-official-3', '2026-12-03-public-prompts', '2026-12-04-real-segments-dev'].map(d => join(nlu, 'eval-results', d))]
const heldFiles = [join(nlu, '.local-data/brainvss/e1/v11/dev.inputs.jsonl'), join(nlu, '.local-data/brainvss/e1/v11/fresh-f.inputs.jsonl')]
let scanned = 0
for (const f of [...heldDirs.flatMap(walk), ...heldFiles.filter(existsSync)]) { if (/\.(jsonl?|csv|txt|md|tsv)(\.gz|\.pending)?$/u.test(f)) { scanFile(f); scanned++ } }
// texts drawn before (an earlier pilot)
const excluded = new Set((named.exclude ?? '').split(',').filter(Boolean).flatMap(f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).text)))
for (const p of pieces) if (excluded.has(p.text)) hit(p, 'drawn before')
const heldCount = {}
for (const p of pieces) if (p.held) heldCount[p.held] = (heldCount[p.held] ?? 0) + 1

// ---------- stratified draw: equal shares of the sources, the bucket weights, at most 2 pieces of one turn ----------
const rank = p => createHash('sha256').update(seed + '\0' + p.source + '\0' + p.text).digest('hex')
const sources = Object.keys(LICENCE), free = pieces.filter(p => !p.held).sort((a, b) => rank(a).localeCompare(rank(b)))
const sum = weights.reduce((s, x) => s + x, 0), perTurn = new Map(), out = []
for (const [si, source] of sources.entries()) {
  const forSource = Math.round(total * (si + 1) / sources.length) - Math.round(total * si / sources.length)
  let taken = 0
  for (const [bi, bucket] of BUCKETS.entries()) {
    const quota = bi === BUCKETS.length - 1 ? forSource - taken : Math.round(forSource * weights[bi] / sum)
    let got = 0
    for (const p of free) {
      if (got >= quota) break
      if (p.source !== source || p.bucket !== bucket) continue
      const turn = p.source + '/' + p.source_id
      if ((perTurn.get(turn) ?? 0) >= 2) continue
      perTurn.set(turn, (perTurn.get(turn) ?? 0) + 1); out.push(p); got++
    }
    taken += got
  }
}
const rows = out.map((p, i) => ({id: `q${String(i + 1).padStart(4, '0')}`, text: p.text, source: p.source, source_id: p.source_id, turn: p.source_id, segment: p.segment, words: p.words, bucket: p.bucket,
  licence: LICENCE[p.source][0], licence_url: LICENCE[p.source][1], url: LICENCE[p.source][2]}))
writeFileSync(outFile, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
const table = {}
for (const r of rows) { table[r.source] ??= Object.fromEntries(BUCKETS.map(b => [b, 0])); table[r.source][r.bucket]++ }
console.log(JSON.stringify({turns: turns.length, pieces: pieces.length, left, heldOutFilesScanned: scanned, heldOut: heldCount, drawn: rows.length, table}, null, 1))
