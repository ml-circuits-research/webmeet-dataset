// Compare the readers' circuits on the real segments and prepare judge packets.
//   node tools/real-turns/route-segments.mjs stats
//   node tools/real-turns/route-segments.mjs sample [--per 100] [--seed real-segments-calibration-1]
// Input: imported/_work/real-segments-v1/read/<reader>/<source>/NNNN.jsonl (read-segments.mjs), readers spacy and rvss.
// Classes of a segment: agree (both readers wrote a valid circuit with the same core, the form the benchmark
// compares), differ (both valid, different cores), one (only one reader wrote a valid circuit), none.
// stats prints the classes per source. sample draws --per segments of every source and class by a seeded hash and
// writes judge packets (n, text, sop) under imported/_work/real-segments-v1/calibration/<class>-<reader>/<source>/
// for tools/real-turns/judge-labels.sh: the acceptance rate of each class decides which class can be labelled
// without a judge and which reader's circuit is judged first in the others.
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu')
const {coreOf, validateSyntax} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
const [action, ...args] = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i += 2) named[args[i].slice(2)] = args[i + 1]
const work = join(root, 'imported/_work/real-segments-v1'), read = join(work, 'read')
const lines = file => readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
const core = (text, sop) => sop && validateSyntax(text, sop).valid ? coreOf(text, sop) : null
const rows = []
for (const source of ['gsm8k', 'oasst2', 'wildchat']) {
  const dir = join(read, 'spacy', source)
  for (const file of existsSync(dir) ? readdirSync(dir).sort() : []) {
    const other = join(read, 'rvss', source, file)
    if (!existsSync(other)) continue
    const rvss = new Map(lines(other).map(r => [r.n, r]))
    for (const s of lines(join(dir, file))) {
      const r = rvss.get(s.n)
      if (!r || r.text !== s.text) continue
      const a = core(s.text, s.sop), b = core(s.text, r.sop)
      rows.push({source, file, n: s.n, text: s.text, spacy: a ? s.sop : null, rvss: b ? r.sop : null,
        kind: a && b ? (a === b ? 'agree' : 'differ') : a || b ? 'one' : 'none'})
    }
  }
}
const count = {}
for (const r of rows) { const c = (count[r.source] ??= {segments: 0, agree: 0, differ: 0, one: 0, none: 0}); c.segments++; c[r.kind]++ }
console.log(JSON.stringify(count, null, 1))
if (action === 'sample') {
  const per = Number(named.per ?? 100), seed = named.seed ?? 'real-segments-calibration-1'
  const rank = r => createHash('sha256').update(seed + '\0' + r.text).digest('hex')
  for (const source of Object.keys(count)) for (const kind of ['agree', 'differ', 'one']) {
    const drawn = rows.filter(r => r.source === source && r.kind === kind).sort((a, b) => rank(a).localeCompare(rank(b))).slice(0, per)
    for (const reader of kind === 'agree' ? ['spacy'] : ['spacy', 'rvss']) {
      const packet = drawn.filter(r => r[reader]).map((r, i) => JSON.stringify({n: i + 1, text: r.text, sop: r[reader]}))
      if (!packet.length) continue
      const dir = join(work, 'calibration', kind + '-' + reader, source)
      mkdirSync(dir, {recursive: true})
      writeFileSync(join(dir, '0001.circuits.jsonl'), packet.join('\n') + '\n')
    }
  }
}
