// Chooses the long texts extracted by extract.py and writes them as dataset files: exactly 100 texts held out, the rest
// for training (owner, 2026-11-29):
//   node tools/long-texts/select.mjs [--seed long-2026-11-29] [--dry]
// Reads imported/_work/long-texts/<source>.jsonl ({source, kind, group, text, words, title, url, doc, para}) of every
// source. Writes syntax/train/general/long-texts/<source>/NNNN.csv (training) and syntax/eval/nlu/long-texts/<source>/NNNN.csv (held
// out, never trained on): at most 100 rows per file, columns text,sop,source,accepted_by, sop empty. A group (a dialogue
// tree, a meeting, an article, a book chapter, a photograph) is on one side only: the other rows of a held-out group are left
// out of the import (listed in imported/_work/long-texts/dropped-for-held-out-groups.jsonl). Paragraph rows come first,
// then the documents, each document's paragraphs in order; documents.jsonl beside the files lists every document:
// {doc, title, url, kind, words, paragraphs: [{n, text, row[, reason]}]} in the order of the text (the rows are found by
// their text). The held-out choice is described where it is made (below) and in syntax/eval/nlu/long-texts/README.md. No language model.
//
// Every text must be new: its normalised text (lower case, letters and digits only) is not in syntax/train/, legacy/ or
// syntax/eval/nlu/ outside long-texts/, nor already chosen. A text the symbolic-spell checker (strategy trained-model) would change
// is left out, as in the earlier imports (a change that touches only a hesitation word is not a typo); a document's
// paragraph that fails stays in documents.jsonl with row false. The left-out texts and the checker's proposals go to
// imported/_work/long-texts/spell-candidates.jsonl (not sent to symbolic-spell: unverified).
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, appendFileSync, rmSync} from 'node:fs'
import {join, dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {fork} from 'node:child_process'
import {createHash} from 'node:crypto'
import {rawRows, firstCell} from '../layers.mjs'

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../..')
const work = join(root, 'imported/_work/long-texts'), cacheFile = join(work, 'spell-cache.jsonl')
const spellDir = resolve(root, '../symbolic-spell')
const HESITATION = new Set(['um', 'umm', 'uh', 'uhh', 'uhm', 'er', 'err', 'erm', 'hmm', 'hm', 'mm', 'ah', 'eh', 'ahh', 'mm-hmm', 'uh-huh', 'mm-mm', 'uh-uh'])

// paragraphs (rows) and documents wanted per source (training and held out together)
const PLAN = {
  'oasst2': {paragraphs: 1000, documents: 0, groupCap: 2},
  'dolly-15k': {paragraphs: 450, documents: 0, groupCap: 1},
  'ami': {paragraphs: 700, documents: 5, groupCap: 6},
  'docci': {paragraphs: 450, documents: 0, groupCap: 1},
  'simple-wikipedia': {paragraphs: 300, documents: 16, groupCap: 3},
  'wikipedia': {paragraphs: 250, documents: 12, groupCap: 2},
  'wikinews': {paragraphs: 300, documents: 4, groupCap: 2},
  'wikibooks': {paragraphs: 250, documents: 0, groupCap: 2},
  'gutenberg': {paragraphs: 300, documents: 20, groupCap: 3},
}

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
  const args = process.argv.slice(2), named = {}
  for (let i = 0; i < args.length; i++) { if (args[i] === '--dry') named.dry = true; else if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i] }
  const seed = named.seed ?? 'long-2026-11-29', dry = Boolean(named.dry)
  const only = Object.keys(PLAN)   // always every source: the held-out choice is made over all of them

  const norm = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const rand = key => parseInt(createHash('sha256').update(seed + '\0' + key).digest('hex').slice(0, 12), 16) / 2 ** 48
  const shuffle = (list, key) => list.map((x, i) => [rand(key + '\0' + i + '\0' + (x.text ?? x.id ?? '')), x]).sort((a, b) => a[0] - b[0]).map(p => p[1])
  const walk = dir => !existsSync(dir) ? [] : readdirSync(dir).flatMap(entry => { const path = join(dir, entry); return statSync(path).isDirectory() ? walk(path) : path.endsWith('.csv') ? [path] : [] })
  const textsOf = dir => walk(dir).flatMap(file => rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell).filter(t => t.trim()))
  const longOut = [join(root, 'syntax/train/general/long-texts'), join(root, 'syntax/eval/nlu/long-texts')]
  const known = new Set()
  for (const dir of ['syntax/train', 'legacy', 'syntax/eval/nlu'])
    for (const file of walk(join(root, dir))) if (!longOut.some(o => file.startsWith(o + '/')))
      for (const t of rawRows(readFileSync(file, 'utf8')).slice(1).map(firstCell)) if (t.trim()) known.add(norm(t))
  console.log(`known normalised texts: ${known.size}`)

  // ---- spell check with a cache
  const cache = new Map()
  if (existsSync(cacheFile)) for (const line of readFileSync(cacheFile, 'utf8').split('\n')) if (line) { const v = JSON.parse(line); cache.set(v.text, v) }
  let workers = null
  const spell = async texts => {
    const todo = [...new Set(texts.filter(t => !cache.has(t)))]
    if (!todo.length) return
    workers ??= await Promise.all(Array.from({length: Number(named.workers ?? 3)}, () => new Promise(done => {
      const child = fork(fileURLToPath(import.meta.url), [], {env: {...process.env, SPELL_WORKER: '1'}})
      child.once('message', () => done(child))
    })))
    for (let i = 0; i < todo.length; i += 3000) {
      const chunk = todo.slice(i, i + 3000), parts = workers.map((_, k) => chunk.filter((_, j) => j % workers.length === k))
      const results = await Promise.all(workers.map((w, k) => new Promise(done => { w.once('message', m => done(m.out)); w.send(parts[k]) })))
      const lines = []
      for (const v of results.flat()) { cache.set(v.text, v); lines.push(JSON.stringify(v)) }
      appendFileSync(cacheFile, lines.join('\n') + '\n')
    }
  }
  const typo = text => { const v = cache.get(text); return v.clean !== text && v.corrections.some(([original]) => !HESITATION.has(String(original).toLowerCase())) }
  const candidates = []

  const quote = cell => /[",\n\r]/u.test(cell) ? '"' + cell.replaceAll('"', '""') + '"' : cell
  const report = {}, pools = []
  for (const source of only) {
    const plan = PLAN[source], file = join(work, source + '.jsonl')
    if (!plan || !existsSync(file)) { console.log(`${source}: no candidates`); continue }
    const all = readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
    await spell(all.filter(r => !known.has(norm(r.text))).map(r => r.text))
    const counts = {candidates: all.length, known: 0, duplicate: 0, typo: 0, groupCap: 0}
    const chosen = new Set()
    const usable = r => {
      const k = norm(r.text)
      if (known.has(k)) { counts.known++; return false }
      if (chosen.has(k)) { counts.duplicate++; return false }
      if (typo(r.text)) { counts.typo++; candidates.push({old: r.text, proposed: cache.get(r.text).clean, corrections: cache.get(r.text).corrections, source}); return false }
      return true
    }

    // documents first. Every paragraph of a document is a row, except one already in the dataset or repeated (a short
    // reply like "Yes, exactly." in a transcript) and one the spell checker would change; such a paragraph stays in
    // documents.jsonl with row false and the reason, so the order of the text is kept. A document is taken when at most
    // 5% of its paragraphs (at least 1) fail the spell check and at least 80% of them are rows.
    const docs = new Map()
    for (const r of all.filter(r => r.doc)) { if (!docs.has(r.doc)) docs.set(r.doc, []); docs.get(r.doc).push(r) }
    const docsOut = [], docGroups = new Set()
    // in seeded order, the kinds of document taking turns (a source with stories and instruction books gives both)
    const byKind = new Map()
    for (const d of shuffle([...docs.entries()].map(([id, paras]) => ({id, paras})), 'docs-' + source)) { const k = d.paras[0].kind; if (!byKind.has(k)) byKind.set(k, []); byKind.get(k).push(d) }
    const docOrder = []
    for (let i = 0, lists = [...byKind.values()]; lists.some(l => i < l.length); i++) for (const l of lists) if (i < l.length) docOrder.push(l[i])
    for (const [id, paras] of docOrder.map(d => [d.id, d.paras])) {
      if (docsOut.length >= plan.documents) break
      if (docGroups.has(paras[0].group)) continue                                                  // one document per group
      paras.sort((a, b) => a.para - b.para)
      const seenHere = new Set(), marks = paras.map(p => {
        const k = norm(p.text)
        const reason = known.has(k) || chosen.has(k) || seenHere.has(k) ? 'duplicate' : typo(p.text) ? 'spelling' : null
        seenHere.add(k)
        return reason
      })
      const spelling = marks.filter(m => m === 'spelling').length, rowsHere = marks.filter(m => !m).length
      if (spelling > Math.max(1, Math.floor(0.05 * paras.length)) || rowsHere < 0.8 * paras.length) continue
      const rows = paras.filter((p, i) => !marks[i])
      for (const p of rows) chosen.add(norm(p.text))
      docGroups.add(paras[0].group)
      docsOut.push({doc: id, group: paras[0].group, title: paras[0].title, url: paras[0].url, kind: paras[0].kind, paras, marks, rows})
    }

    // paragraphs: round robin over the kinds of the source, at most groupCap per group
    const buckets = new Map()
    for (const r of shuffle(all.filter(r => !r.doc), 'paras-' + source)) { if (!buckets.has(r.kind)) buckets.set(r.kind, []); buckets.get(r.kind).push(r) }
    const lists = [...buckets.values()], parasOut = [], perGroup = new Map()
    for (let i = 0; parasOut.length < plan.paragraphs && lists.some(l => i < l.length); i++)
      for (const l of lists) {
        if (i >= l.length || parasOut.length >= plan.paragraphs) continue
        const r = l[i]
        if ((perGroup.get(r.group) ?? 0) >= plan.groupCap) { counts.groupCap++; continue }
        if (!usable(r)) continue
        chosen.add(norm(r.text)); perGroup.set(r.group, (perGroup.get(r.group) ?? 0) + 1); parasOut.push(r)
      }

    pools.push({source, parasOut, docsOut})
    report[source] = counts
    for (const k of chosen) known.add(k)
    console.log(source, JSON.stringify(counts), 'paragraphs', parasOut.length, 'documents', docsOut.length)
  }

  // ---- the held-out set: exactly 100 texts (owner, 2026-11-29), chosen for diversity by a criterion fixed in advance
  // (syntax/eval/nlu/long-texts/README.md): 5 whole documents (one each of a meeting transcript, a Simple English and an English
  // Wikipedia article, a how-to (Wikibooks, else a chapter of a Gutenberg instruction book, else a news article), a story chapter) and 95 paragraphs in fixed quotas per kind of text,
  // each kind spread over five length bands and its sources in turn, and within a slot the paragraph whose content words
  // are farthest (Jaccard) from every text chosen so far. Nothing here looks at labels or results.
  const CLASS = r => ({'oasst2': 'request', 'docci': 'scene description', 'wikinews': 'news report', 'wikibooks': 'how-to',
    'simple-wikipedia': 'encyclopedic', 'wikipedia': 'encyclopedic'})[r.source]
    ?? (r.source === 'dolly-15k' ? (r.kind === 'request' ? 'request' : r.kind === 'encyclopedic' ? 'encyclopedic' : 'answer prose')
    : r.source === 'ami' ? (r.kind === 'meeting-turn' ? 'meeting transcript' : 'meeting notes')
    : r.source === 'gutenberg' ? (r.kind === 'instructions' ? 'how-to' : 'story') : 'other')
  const QUOTA = {'request': 19, 'meeting notes': 10, 'meeting transcript': 8, 'how-to': 12, 'news report': 10, 'answer prose': 9,
    'scene description': 12, 'encyclopedic': 10, 'story': 5}
  const BANDS = [[40, 60], [60, 90], [90, 140], [140, 220], [220, 401]]
  // the document slots, each a list of choices tried in order: the first choice with a document fills the slot
  const DOC_SLOTS = [
    [d => d.source === 'ami'], [d => d.source === 'simple-wikipedia'], [d => d.source === 'wikipedia'],
    [d => d.source === 'wikibooks', d => d.source === 'gutenberg' && d.kind === 'instructions', d => d.source === 'wikinews'],
    [d => d.source === 'gutenberg' && d.kind === 'story']]
  const FUNCTION = new Set('about above after again against also among and another any are around because been before being below between both but can could did does doing down during each either even every from further had has have having here hers herself himself however into itself just many more most much must neither never none nor not now often once only other others ought ours ourselves over own same shall should since some such than that their theirs them themselves then there these they this those though through thus together under until upon very was were what when where whether which while whom whose will with within without would your yours yourself yourselves'.split(' '))
  const content = text => new Set((text.toLowerCase().match(/\p{L}{4,}/gu) ?? []).filter(w => !FUNCTION.has(w)))
  const distance = (a, b) => { let inter = 0; for (const w of a) if (b.has(w)) inter++; return 1 - inter / ((a.size + b.size - inter) || 1) }
  const heldGroups = new Set(), heldTexts = [], heldDocs = [], picked = []
  const allDocs = pools.flatMap(p => p.docsOut.map(d => ({...d, source: p.source})))
  for (const [slot, choices] of DOC_SLOTS.entries()) {
    const docs = choices.map(choice => allDocs.filter(choice)).find(list => list.length)
    if (!docs) continue
    const d = pools.flatMap(p => p.docsOut).find(x => x.doc === shuffle(docs.map(d => ({text: d.doc, d})), 'held-doc-' + slot)[0].d.doc)
    heldDocs.push(d); heldGroups.add(d.group); picked.push(content(d.rows.map(r => r.text).join(' ')))
  }
  const allParas = pools.flatMap(p => p.parasOut)
  for (const [cls, quota] of Object.entries(QUOTA)) {
    const ofClass = allParas.filter(r => CLASS(r) === cls), sources = [...new Set(ofClass.map(r => r.source))].sort()
    for (let k = 0; k < quota; k++) {
      const band = BANDS[k % BANDS.length], source = sources[k % sources.length]
      let pool = ofClass.filter(r => !heldGroups.has(r.group) && r.words >= band[0] && r.words < band[1])
      if (pool.some(r => r.source === source)) pool = pool.filter(r => r.source === source)
      if (!pool.length) pool = ofClass.filter(r => !heldGroups.has(r.group))
      if (!pool.length) break
      pool = shuffle(pool, `held-${cls}-${k}`).slice(0, 400)
      let best = pool[0], bestScore = -1
      for (const r of pool) {
        const c = content(r.text), score = picked.length ? Math.min(...picked.map(p => distance(c, p))) : 1
        if (score > bestScore) { best = r; bestScore = score }
      }
      heldTexts.push(best); heldGroups.add(best.group); picked.push(content(best.text))
    }
  }
  console.log(`held out: ${heldTexts.length} paragraphs and ${heldDocs.length} documents (${heldTexts.length + heldDocs.length} texts)`)
  const heldText = new Set(heldTexts.map(r => r.text))
  const dropped = []
  for (const pool of pools) {
    const {source, parasOut, docsOut} = pool
    // a held-out group keeps nothing on the training side: its other rows are left out of the import
    for (const r of parasOut) if (heldGroups.has(r.group) && !heldText.has(r.text)) dropped.push({source, text: r.text, group: r.group})
    for (const d of docsOut) if (heldGroups.has(d.group) && !heldDocs.includes(d)) dropped.push(...d.rows.map(r => ({source, text: r.text, group: d.group, doc: d.doc})))
    const sides = [
      [false, 'syntax/train/general/long-texts', shuffle(parasOut.filter(r => !heldGroups.has(r.group)), 'order-' + source), docsOut.filter(d => !heldGroups.has(d.group))],
      [true, 'syntax/eval/nlu/long-texts', parasOut.filter(r => heldText.has(r.text)), docsOut.filter(d => heldDocs.includes(d))]]
    for (const [side, dirName, paras, ds] of sides) {
      const dir = join(root, dirName, source), rows = [...paras, ...ds.flatMap(d => d.rows)]
      if (!dry) {
        if (existsSync(dir)) for (const f of readdirSync(dir)) if (/^\d{4}\.csv$/u.test(f) || f === 'documents.jsonl') rmSync(join(dir, f))
        if (rows.length) {
          mkdirSync(dir, {recursive: true})
          for (let i = 0, n = 1; i < rows.length; i += 100, n++)
            writeFileSync(join(dir, String(n).padStart(4, '0') + '.csv'), 'text,sop,source,accepted_by\n' + rows.slice(i, i + 100).map(r => [quote(r.text), '', quote(source), ''].join(',')).join('\n') + '\n')
          if (ds.length) writeFileSync(join(dir, 'documents.jsonl'), ds.map(d => JSON.stringify({doc: d.doc, title: d.title, url: d.url, kind: d.kind,
            words: d.paras.reduce((a, p) => a + p.words, 0), paragraphs: d.paras.map((p, i) => ({n: i + 1, text: p.text, row: !d.marks[i], ...(d.marks[i] ? {reason: d.marks[i]} : {})}))})).join('\n') + '\n')
        }
      }
      const words = rows.map(r => r.words).sort((a, b) => a - b)
      report[`${dirName}/${source}`] = {rows: rows.length, paragraphs: paras.length, documents: ds.length, documentParagraphs: ds.reduce((a, d) => a + d.rows.length, 0),
        documentGaps: ds.reduce((a, d) => a + d.paras.length - d.rows.length, 0), groups: new Set(rows.map(r => r.group)).size,
        words: {total: words.reduce((a, b) => a + b, 0), median: words[Math.floor(words.length / 2)] ?? 0, p90: words[Math.floor(words.length * 0.9)] ?? 0, max: words.at(-1) ?? 0},
        kinds: rows.reduce((m, r) => (m[r.kind] = (m[r.kind] ?? 0) + 1, m), {})}
    }
  }
  report.heldOut = {paragraphs: heldTexts.map(r => ({source: r.source, kind: r.kind, class: CLASS(r), words: r.words, group: r.group})),
    documents: heldDocs.map(d => ({doc: d.doc, title: d.title, paragraphs: d.rows.length, words: d.rows.reduce((a, r) => a + r.words, 0)})),
    droppedFromTraining: dropped.length}
  if (!dry) writeFileSync(join(work, 'dropped-for-held-out-groups.jsonl'), dropped.map(d => JSON.stringify(d)).join('\n') + '\n')
  workers?.forEach(w => w.disconnect())
  if (!dry && candidates.length) {
    const candFile = join(work, 'spell-candidates.jsonl')
    const seen = new Set(existsSync(candFile) ? readFileSync(candFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).old) : [])
    const fresh = candidates.filter(c => !seen.has(c.old))
    if (fresh.length) appendFileSync(candFile, fresh.map(c => JSON.stringify(c)).join('\n') + '\n')
  }
  writeFileSync(join(work, 'select-report.json'), JSON.stringify(report, null, 1))
  console.log(JSON.stringify(report, null, 1))
}
