// Draws the real-prose pieces to label (2026-12-05): English prose pieces of 6-40 words from permissive sources
// already used by webmeet-dataset, cut with the library cutter, with every evaluation text and every text already in
// syntax/train/ held out. The design follows tools/real-turns/new-sources.mjs (screens and held-out scan).
//   node tools/real-prose/pieces.mjs --turns <turns.jsonl> --out <pieces.jsonl> [--total 46000] [--seed real-prose-1]
// Inputs:
//   <turns.jsonl> from dump-turns.py: WildChat (user turns and assistant answers), oasst2 (prompter and assistant), GSM8K
//     (questions and answers), training sides only;
//   /home/salboaie/work/sopworlds/local-llm/data/qa-pipeline/: HH-RLHF helpful-base train (human and assistant turns),
//     HelpSteer2 train (first prompt turn and response), FineWeb-Edu sample-10BT (400 documents);
//   imported/_work/long-texts/: DOCCI descriptions, AMI meeting notes (abstract, decisions, problems, actions; no
//     transcripts), Wikinews reports, Project Gutenberg books; groups (photo, meeting, article, chapter) held out in
//     syntax/eval/nlu/long-texts are left out whole.
// Not used (licence): Dolly-15k, Wikipedia, Simple Wikipedia, Wikibooks (CC-BY-SA), WikiHow (non-commercial).
// Cut: readerInput(text, {segments: true}) of soplang-nlu/lib/syntax.mjs (the library's segment cut, as the official
// benchmark v3 cuts its real turns). Kept: non-literal pieces of 6-40 words (wordsOf), isProse of
// tests/benchmark/syntax/official/prose-filter.mjs, no link / e-mail / phone, English letters, at most 3 pieces per turn.
// Held out (a piece is dropped when its letters-and-digits form equals a held-out text, sentence or line, or it shares
// a run of 8 words with one): webmeet-dataset syntax/eval/nlu/ and syntax/train/ (all labelled texts, real-segments included),
// soplang-nlu tests/benchmark/, eval-results official-1/2/3, public-prompts, real-segments-dev, qa-formaliser,
// qa-pipeline, the v11 brainVSS dev and fresh-f lists; and the hashed evaluation inventory of
// .local-data/official/real-import/evaluation-normalized.txt (tools/real-turns/inventory.py), checked for the piece
// and for its whole turn.
// Draw: per source a quota, within it the length shares 6-10 / 11-20 / 21-40 = 25 / 40 / 35%, by a seeded hash rank.
import {createHash} from 'node:crypto'
import {existsSync, readFileSync, readdirSync, writeFileSync, statSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {readerInput, wordsOf} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
const {readCsv} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const {isProse} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/official/prose-filter.mjs')))
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i += 2) named[args[i].slice(2)] = args[i + 1]
const outFile = named.out, total = Number(named.total ?? 46000), seed = named.seed ?? 'real-prose-1'
const data = '/home/salboaie/work/sopworlds/local-llm/data/qa-pipeline', long = join(root, 'imported/_work/long-texts')
const LICENCE = {
  wildchat: ['ODC-BY-1.0', 'https://opendatacommons.org/licenses/by/1-0/', 'https://huggingface.co/datasets/allenai/WildChat-1M'],
  oasst2: ['Apache-2.0', 'https://www.apache.org/licenses/LICENSE-2.0', 'https://huggingface.co/datasets/OpenAssistant/oasst2'],
  gsm8k: ['MIT', 'https://opensource.org/license/mit', 'https://huggingface.co/datasets/openai/gsm8k'],
  'hh-rlhf': ['MIT', 'https://opensource.org/license/mit', 'https://huggingface.co/datasets/Anthropic/hh-rlhf'],
  helpsteer2: ['CC-BY-4.0', 'https://creativecommons.org/licenses/by/4.0/', 'https://huggingface.co/datasets/nvidia/HelpSteer2'],
  'fineweb-edu': ['ODC-BY-1.0', 'https://opendatacommons.org/licenses/by/1-0/', 'https://huggingface.co/datasets/HuggingFaceFW/fineweb-edu'],
  docci: ['CC-BY-4.0', 'https://creativecommons.org/licenses/by/4.0/', 'https://google.github.io/docci'],
  ami: ['CC-BY-4.0', 'https://creativecommons.org/licenses/by/4.0/', 'https://groups.inf.ed.ac.uk/ami/corpus/'],
  wikinews: ['CC-BY-2.5 / CC-BY-4.0', 'https://en.wikinews.org/wiki/Wikinews:Copyright', 'https://en.wikinews.org'],
  gutenberg: ['public domain (USA)', 'https://www.gutenberg.org/policy/license.html', 'https://www.gutenberg.org'],
}
// pieces per source and kind (share of the total)
const QUOTA = {'wildchat/user': 8000, 'wildchat/assistant': 5000, 'oasst2/prompter': 4000, 'oasst2/assistant': 6000,
  'gsm8k/question': 2000, 'gsm8k/answer': 2000, 'hh-rlhf/human': 2500, 'hh-rlhf/assistant': 2500, 'helpsteer2/prompt': 2500,
  'helpsteer2/response': 3000, 'fineweb-edu/document': 2500, 'docci/scene-description': 3000, 'ami/meeting-notes': 800,
  'wikinews/news-report': 1500, 'gutenberg/book': 2500}
const qsum = Object.values(QUOTA).reduce((s, x) => s + x, 0)
const SHARE = {'6-10': 25, '11-20': 40, '21-40': 35}
const bucketOf = n => n <= 10 ? '6-10' : n <= 20 ? '11-20' : '21-40'
const gz = file => gunzipSync(readFileSync(file)).toString('utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
const jsonl = file => readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
const loose = text => String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// ---------- turns ----------
const turns = []  // {source, kind, source_id, group, text}
for (const t of jsonl(named.turns)) turns.push(t)
gz(join(data, 'hh-rlhf/helpful-base-train.jsonl.gz')).forEach((r, i) => {
  r.chosen.split(/\n\n(?=Human: |Assistant: )/u).filter(Boolean).forEach((t, k) => {
    const m = /^(Human|Assistant): ([\s\S]*)$/u.exec(t)
    if (m) turns.push({source: 'hh-rlhf', kind: m[1].toLowerCase(), source_id: `helpful-base/train/${i}/${k}`, group: `helpful-base/train/${i}`, text: m[2].trim()})
  })
})
{
  const seen = new Set()
  gz(join(data, 'helpsteer2/train.jsonl.gz')).forEach((r, i) => {
    const first = r.prompt.split('<extra_id_1>')[0].trim()
    if (!seen.has(first)) { seen.add(first); turns.push({source: 'helpsteer2', kind: 'prompt', source_id: `train/${i}/prompt`, group: first.slice(0, 200), text: first}) }
    turns.push({source: 'helpsteer2', kind: 'response', source_id: `train/${i}/response`, group: first.slice(0, 200), text: r.response})
  })
}
for (const f of readdirSync(join(data, 'fineweb-edu')).filter(f => f.endsWith('.json')).sort())
  for (const {row} of JSON.parse(readFileSync(join(data, 'fineweb-edu', f), 'utf8')).rows) turns.push({source: 'fineweb-edu', kind: 'document', source_id: row.id, group: row.id, text: row.text})
{
  // long-text candidates; groups with a text in syntax/eval/nlu/ (held out) are left out whole
  const nluTexts = new Set()
  const walkCsv = dir => readdirSync(dir, {recursive: true}).map(String).filter(f => f.endsWith('.csv')).map(f => join(dir, f))
  for (const f of walkCsv(join(root, 'syntax/eval/nlu'))) for (const r of readCsv(readFileSync(f, 'utf8')).slice(1)) if (r[0]) nluTexts.add(loose(r[0]))
  const heldGroups = new Set(jsonl(join(long, 'dropped-for-held-out-groups.jsonl')).map(r => r.source + '/' + r.group))
  const rows = ['docci', 'ami', 'wikinews', 'gutenberg'].flatMap(s => jsonl(join(long, s + '.jsonl')))
  for (const r of rows) if (nluTexts.has(loose(r.text))) heldGroups.add(r.source + '/' + r.group)
  for (const r of rows) {
    if (heldGroups.has(r.source + '/' + r.group)) continue
    if (r.source === 'ami' && !/^meeting-(abstract|decisions|problems|actions)$/u.test(r.kind)) continue
    const kind = r.source === 'ami' ? 'meeting-notes' : r.source === 'gutenberg' ? 'book' : r.kind
    turns.push({source: r.source, kind, source_id: `${r.group}/${r.doc ?? ''}/${r.para ?? ''}/${createHash('sha256').update(r.text).digest('hex').slice(0, 12)}`, group: r.group, text: r.text})
  }
}

// ---------- pieces, screened ----------
const screen = t => {
  if (/[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/|www\.|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/iu.test(t)) return 'contact or link'
  const letters = t.match(/\p{L}/gu) ?? [], ascii = t.match(/[A-Za-z]/gu) ?? []
  if (letters.length < 4 || ascii.length / letters.length < 0.97) return 'not English letters'
  if (/<extra_id|\b(Human|Assistant):/u.test(t)) return 'dialogue marker'
  if (!isProse(t)) return 'not prose'
  return null
}
const rank = s => createHash('sha256').update(seed + '\0' + s).digest('hex')
const left = {'contact or link': 0, 'not English letters': 0, 'dialogue marker': 0, 'not prose': 0, literal: 0, 'outside 6-40 words': 0, duplicate: 0, 'kind without quota': 0}
const cands = new Map()  // key source/kind/bucket -> [piece]
{
  const seen = new Set()
  for (const t of turns) {
    const key = t.source + '/' + t.kind
    if (!QUOTA[key]) { left['kind without quota']++; continue }
    const {segments} = readerInput(t.text, {segments: true})
    const parts = segments.length ? segments : [{start: 0, body: 0, end: t.text.length, literal: false}]
    parts.forEach((p, k) => {
      const content = t.text.slice(p.body, p.end).trim(), count = wordsOf(content).length
      if (p.literal) return left.literal++
      if (count < 6 || count > 40) return left['outside 6-40 words']++
      const why = screen(content)
      if (why) return left[why]++
      const l = loose(content)
      if (seen.has(l)) return left.duplicate++
      seen.add(l)
      const b = key + '/' + bucketOf(count)
      ;(cands.get(b) ?? cands.set(b, []).get(b)).push({text: content, source: t.source, kind: t.kind, source_id: t.source_id, group: t.group, turnText: t.text, segment: k, words: count, bucket: bucketOf(count), r: rank(content)})
    })
  }
}
// oversample (3x the quota of each cell, by rank) before the held-out scan
const pool = []
for (const [key, q] of Object.entries(QUOTA)) for (const [b, share] of Object.entries(SHARE)) {
  const list = (cands.get(key + '/' + b) ?? []).sort((x, y) => x.r.localeCompare(y.r))
  pool.push(...list.slice(0, Math.ceil(3 * total * q / qsum * share / 100)))
}

// ---------- held out ----------
const grams = l => { const w = l.split(' ').filter(Boolean), g = []; for (let i = 0; i + 8 <= w.length; i++) g.push(w.slice(i, i + 8).join(' ')); return g }
const whole = new Map(), byGram = new Map()
for (const p of pool) {
  p.loose = loose(p.text)
  ;(whole.get(p.loose) ?? whole.set(p.loose, []).get(p.loose)).push(p)
  for (const g of grams(p.loose)) (byGram.get(g) ?? byGram.set(g, []).get(g)).push(p)
}
const hit = (p, why) => { p.held ??= why }
function scanText(value) {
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
  ...['2026-11-30-official-1', '2026-12-04-official-2', '2026-12-04-official-3', '2026-12-03-public-prompts', '2026-12-04-real-segments-dev',
    '2026-12-05-qa-formaliser', '2026-12-05-qa-pipeline'].map(d => join(nlu, 'eval-results', d))]
const heldFiles = [join(nlu, '.local-data/brainvss/e1/v11/dev.inputs.jsonl'), join(nlu, '.local-data/brainvss/e1/v11/fresh-f.inputs.jsonl')]
let scanned = 0
for (const f of [...heldDirs.flatMap(walk), ...heldFiles.filter(existsSync)]) {
  if (/\/cache\//u.test(f)) continue
  if (/\.(jsonl?|csv|txt|md|tsv)(\.gz|\.pending)?$/u.test(f)) { scanFile(f); scanned++ }
}
// the hashed evaluation inventory: sha256 of the normalised text (inventory.py norm), for the piece and its whole turn
const pyNorm = t => (t.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).join(' ')
const sha = t => createHash('sha256').update(t).digest('hex')
const evalHashes = new Set(readFileSync(join(nlu, '.local-data/official/real-import/evaluation-normalized.txt'), 'utf8').split('\n').filter(Boolean))
for (const p of pool) { if (evalHashes.has(sha(pyNorm(p.text)))) hit(p, 'in the evaluation inventory'); else if (evalHashes.has(sha(pyNorm(p.turnText)))) hit(p, 'turn in the evaluation inventory') }
const heldCount = {}
for (const p of pool) if (p.held) heldCount[p.held] = (heldCount[p.held] ?? 0) + 1

// ---------- draw: quota per source/kind and length, at most 3 pieces of one turn ----------
const perTurn = new Map(), out = [], table = {}
for (const [key, q] of Object.entries(QUOTA)) for (const [b, share] of Object.entries(SHARE)) {
  const want = Math.round(total * q / qsum * share / 100)
  let got = 0
  for (const p of pool) {
    if (got >= want) break
    if (p.held || p.source + '/' + p.kind !== key || p.bucket !== b) continue
    const turn = p.source + '/' + p.source_id
    if ((perTurn.get(turn) ?? 0) >= 3) continue
    perTurn.set(turn, (perTurn.get(turn) ?? 0) + 1); out.push(p); got++
  }
  ;(table[key] ??= {})[b] = `${got}/${want}`
}
out.sort((x, y) => x.r.localeCompare(y.r))
const rows = out.map((p, i) => ({id: `p${String(i + 1).padStart(5, '0')}`, text: p.text, source: p.source, kind: p.kind, source_id: p.source_id, group: p.group, segment: p.segment, words: p.words, bucket: p.bucket,
  licence: LICENCE[p.source][0], licence_url: LICENCE[p.source][1], url: LICENCE[p.source][2]}))
writeFileSync(outFile, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
console.log(JSON.stringify({turns: turns.length, candidates: [...cands.values()].reduce((s, l) => s + l.length, 0), left, pool: pool.length, heldOutFilesScanned: scanned, heldOut: heldCount, drawn: rows.length, table}, null, 1))
