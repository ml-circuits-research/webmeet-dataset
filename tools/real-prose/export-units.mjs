// Writes syntax/train/general/real-text-units/: the unit rows labelled by the question-answer formaliser for the brainVSS
// training (soplang-nlu strategies/qa-formaliser/label-rows.mjs, four narrow questions, code builds the circuit,
// validateSyntax; no judge), kept until 2026-12-07 only in soplang-nlu .local-data/silver/:
//   targeted/units-deepseek.jsonl, targeted/units-qwen.jsonl  pieces chosen by error pattern and reader disagreement
//                                                            (soplang-nlu eval-results/2026-12-06-targeted-data/)
//   newsrc/units-deepseek.jsonl, newsrc/units-qwen.jsonl      the units (whole segments and clause pieces) of the new
//                                                            real-text pieces (tools/real-prose/pieces.mjs)
//   node --max-old-space-size=24000 tools/real-prose/export-units.mjs [--dry-run] [--limit-qwen-targeted N]
// Rules (owner, 2026-12-07):
//   - a text equal to a text of syntax/train/ (outside this folder) is no new row: its circuit becomes a further variant
//     of that row (sop2, sop3) when it differs from the row's variants and the row has room; a row with no label gets
//     it as its label;
//   - a text seen twice among the units (DeepSeek first, then Qwen; targeted first) is one row; a second, different
//     circuit is its further variant;
//   - evaluation texts are never added: a text of syntax/eval/nlu/, or one equal (letters and digits) to a text, sentence or line of
//     an evaluation file of soplang-nlu, or sharing a run of 8 words with one, or whose hash is in the evaluation
//     inventory of the real turns (soplang-nlu .local-data/official/real-import/evaluation-normalized.txt);
//   - every row keeps its source corpus, upstream id, licence and url (sources.jsonl), and its writer:
//     source = qa-formaliser:<engine>, accepted_by = schema-valid (no judge read it).
// The folder is rewritten by each run; the variants it adds to other rows stay (a run finds them equal and skips them).
import {createHash} from 'node:crypto'
import {copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {basename, dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), nlu = join(root, '../soplang-nlu'), silver = join(nlu, '.local-data/silver')
const {readCsv, readLabels, writeLabels, labelLine, normalForm, MAX_VARIANTS} = await import(pathToFileURL(join(nlu, 'tests/benchmark/syntax/lib.mjs')))
const {validateSyntax} = await import(pathToFileURL(join(nlu, 'lib/syntax.mjs')))
const args = process.argv.slice(2), dryRun = args.includes('--dry-run')
const limitAt = args.indexOf('--limit-qwen-targeted'), limitQwen = limitAt >= 0 ? Number(args[limitAt + 1]) : Infinity
const out = join(root, 'syntax/train/general/real-text-units'), FOLDER = 'general/real-text-units/'
const jl = f => readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
const csvCell = s => /[",\n\r]/u.test(s) ? '"' + s.replace(/"/gu, '""') + '"' : s
const sha = t => createHash('sha256').update(t).digest('hex')
const engineName = e => e.includes('deepseek') ? 'deepseek-flash' : e.replace(/^local:/u, '')
const stats = {read: {}, invalid: 0, evaluation: {}, rows: 0, variantsInRows: 0, repeatedSame: 0, existing: {same: 0, variant: 0, labelled: 0, full: 0}, bySource: {}}

// ---- the units, with their provenance
const finalRows = new Map(jl(join(silver, 'newsrc/final.jsonl')).map(r => [r.id, r]))
const units = []
for (const [origin, file] of [['targeted', 'targeted/units-deepseek.jsonl'], ['targeted', 'targeted/units-qwen.jsonl'], ['newsrc', 'newsrc/units-deepseek.jsonl'], ['newsrc', 'newsrc/units-qwen.jsonl']]) {
  let list = jl(join(silver, file))
  if (file === 'targeted/units-qwen.jsonl' && list.length > limitQwen) list = list.slice(0, limitQwen)
  stats.read[file] = list.length
  for (const u of list) {
    if (!u.valid || !u.sop || !validateSyntax(u.text, u.sop).valid) { stats.invalid++; continue }
    let prov
    if (origin === 'targeted') prov = {origin: 'targeted piece', source: u.source, source_id: u.source_id, kind: u.kind, segment: u.segment, unit: u.id, category: u.category, licence: u.licence, url: u.url}
    else {
      const r = finalRows.get(u.rows?.[0])
      if (!r) { stats.invalid++; continue }
      prov = {origin: 'new real-text piece, unit ' + u.kind, source: r.source, source_id: r.source_id, kind: r.kind, segment: r.segment, unit: u.id, rows: u.rows.length, licence: r.licence, licence_url: r.licence_url, url: r.url}
    }
    const checks = [...u.problems ?? [], ...Object.entries(u.flags ?? {}).map(([k, v]) => k + (v === true ? '' : ': ' + JSON.stringify(v)))].join('; ')
    units.push({text: u.text, sop: u.sop, source: 'qa-formaliser:' + engineName(u.engine), checks, prov})
  }
}

// ---- held out: evaluation texts
const loose = t => String(t).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const grams = l => { const w = l.split(' ').filter(Boolean), g = []; for (let i = 0; i + 8 <= w.length; i++) g.push(w.slice(i, i + 8).join(' ')); return g }
const whole = new Map(), byGram = new Map()
for (const u of units) {
  u.loose = loose(u.text)
  ;(whole.get(u.loose) ?? whole.set(u.loose, []).get(u.loose)).push(u)
  for (const g of grams(u.loose)) (byGram.get(g) ?? byGram.set(g, []).get(g)).push(u)
}
const hit = (u, why) => { u.held ??= why }
function scanText(value) {
  for (const s of [value, ...value.split(/(?<=[.!?])\s+|\n+/u)]) { const l = loose(s); if (whole.has(l)) for (const u of whole.get(l)) hit(u, 'equals an evaluation text') }
  for (const g of grams(loose(value))) if (byGram.has(g)) for (const u of byGram.get(g)) hit(u, 'shares 8 words with an evaluation text')
}
const scanValue = v => { if (typeof v === 'string') { if (v.length > 3) scanText(v) } else if (v && typeof v === 'object') for (const x of Object.values(v)) scanValue(x) }
function scanFile(file) {
  if (statSync(file).size > 600e6) return
  const content = readFileSync(file, 'utf8')
  if (/\.jsonl$/u.test(file)) { for (const l of content.split('\n')) { if (!l.trim()) continue; try { scanValue(JSON.parse(l)) } catch { scanText(l) } } return }
  if (/\.json$/u.test(file)) { try { scanValue(JSON.parse(content)) } catch { scanText(content) } return }
  if (/\.csv$/u.test(file)) { try { for (const r of readCsv(content)) for (const c of r) if (c && c.length > 3) scanText(c) } catch { scanText(content) } return }
  scanText(content)
}
const walk = dir => existsSync(dir) ? readdirSync(dir, {recursive: true}).map(String).map(f => join(dir, f)).filter(f => { try { return statSync(f).isFile() } catch { return false } }) : []
const ev = readdirSync(join(nlu, 'eval-results')).filter(d => /official|public-prompts|real-segments-dev|qa-formaliser|qa-pipeline|syntax-benchmark|nlu-benchmark|diagnosis|one-judge/u.test(d))
const evalFiles = [join(root, 'syntax/eval/nlu'), join(nlu, 'tests/benchmark'), ...ev.map(d => join(nlu, 'eval-results', d))].flatMap(walk)
  .concat([join(nlu, '.local-data/brainvss/e1/v11/dev.inputs.jsonl'), join(nlu, '.local-data/brainvss/e1/v11/fresh-f.inputs.jsonl')].filter(existsSync))
let scanned = 0
for (const f of evalFiles) if (!/\/(cache|packets)\//u.test(f) && /\.(jsonl?|csv|txt|md|tsv)$/u.test(f)) { scanFile(f); scanned++ }
const pyNorm = t => (t.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).join(' ')
const evalHashes = new Set(readFileSync(join(nlu, '.local-data/official/real-import/evaluation-normalized.txt'), 'utf8').split('\n').filter(Boolean))
for (const u of units) if (evalHashes.has(sha(pyNorm(u.text)))) hit(u, 'in the evaluation inventory')
stats.evalFilesScanned = scanned

// ---- one row per text; existing texts of syntax/train/ get a variant instead
const labels = readLabels(join(root, 'syntax/train'))
const outside = text => { const files = [labels.files.get(text), ...labels.also.get(text) ?? []].filter(Boolean); return files.some(f => !f.startsWith(FOLDER)) }
const rows = new Map(), changes = new Map()
const coreOfLine = (text, sop) => normalForm(text, sop)?.core ?? '\0' + sop
for (const u of units) {
  if (u.held) { stats.evaluation[u.held] = (stats.evaluation[u.held] ?? 0) + 1; continue }
  if (outside(u.text)) {
    const now = changes.has(u.text) ? labelLine(changes.get(u.text)) : labels.get(u.text)
    const fresh = {label: u.sop, source: u.source, accepted_by: 'schema-valid'}
    if (!now) { changes.set(u.text, {text: u.text, ...fresh, extra: []}); stats.existing.labelled++; continue }
    const variants = [now, ...now.extra ?? []], core = coreOfLine(u.text, u.sop)
    if (variants.some(v => v.core === core)) { stats.existing.same++; continue }
    if (variants.length >= MAX_VARIANTS) { stats.existing.full++; continue }
    changes.set(u.text, {text: u.text, label: now.label, source: now.source, accepted_by: now.accepted_by,
      extra: [...(now.extra ?? []).map(e => ({label: e.label, source: e.source, accepted_by: e.accepted_by})), fresh]})
    stats.existing.variant++
    continue
  }
  const row = rows.get(u.text)
  if (!row) { rows.set(u.text, {...u, variants: [{sop: u.sop, source: u.source, core: coreOfLine(u.text, u.sop)}]}); continue }
  const core = coreOfLine(u.text, u.sop)
  if (row.variants.some(v => v.core === core)) { stats.repeatedSame++; continue }
  if (row.variants.length < MAX_VARIANTS) { row.variants.push({sop: u.sop, source: u.source, core}); stats.variantsInRows++ }
}
stats.rows = rows.size

if (!dryRun) {
  if (changes.size) { const w = writeLabels(labels, changes); stats.existing.files = w.files.length }
  for (const d of existsSync(out) ? readdirSync(out) : []) if (!/\.md$/u.test(d)) rmSync(join(out, d), {recursive: true, force: true})
  mkdirSync(out, {recursive: true})
  const bySource = new Map()
  for (const r of rows.values()) (bySource.get(r.prov.source) ?? bySource.set(r.prov.source, []).get(r.prov.source)).push(r)
  const sourceLines = []
  const V = ['sop2', 'source2', 'accepted_by2', 'sop3', 'source3', 'accepted_by3']
  for (const [source, list] of [...bySource.entries()].sort()) {
    mkdirSync(join(out, source), {recursive: true})
    for (let i = 0, k = 1; i < list.length; i += 100, k++) {
      const file = String(k).padStart(4, '0') + '.csv', part = list.slice(i, i + 100), several = part.some(r => r.variants.length > 1)
      const header = ['text', 'sop', 'source', 'accepted_by', ...several ? V : [], 'checks']
      const cells = r => { const [a, ...more] = r.variants; const extra = several ? [0, 1].flatMap(j => more[j] ? [more[j].sop, more[j].source, 'schema-valid'] : ['', '', '']) : []
        return [r.text, a.sop, a.source, 'schema-valid', ...extra, r.checks] }
      writeFileSync(join(out, source, file), [header.join(','), ...part.map(r => cells(r).map(csvCell).join(','))].join('\n') + '\n')
      part.forEach((r, j) => sourceLines.push(JSON.stringify({row: source + '/' + file + '#' + (j + 1), sha256: sha(r.text), ...r.prov})))
    }
    stats.bySource[source] = list.length
    // the licence files of the source, as the other real-text folders hold them
    for (const from of [join(root, 'syntax/train/general/real-text-qa', source), join(root, 'syntax/train/general/real-segments', source)]) {
      if (!existsSync(from)) continue
      for (const f of readdirSync(from)) if (!f.endsWith('.csv') && !statSync(join(from, f)).isDirectory() && !existsSync(join(out, source, f))) copyFileSync(join(from, f), join(out, source, f))
    }
  }
  writeFileSync(join(out, 'sources.jsonl'), sourceLines.join('\n') + '\n')
}
const engines = {}
for (const r of rows.values()) engines[r.variants[0].source] = (engines[r.variants[0].source] ?? 0) + 1
stats.writers = engines
console.log(JSON.stringify(stats, null, 1))
