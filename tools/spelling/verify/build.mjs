// Step 3: turns the model's answers into the correction files. No language model.
//   node tools/spelling/verify/build.mjs [--date 2026-11-28]
// Reads   <date>-candidates.jsonl (detect.mjs), <date>-model-answers.jsonl and <date>-sample-answers.jsonl (verify.mjs).
// Writes  <date>-corrections.jsonl  {old, new, words}: verified, only words that do not exist, new text not yet a message
//         <date>-collisions.jsonl   the same, but new is already the text of another message (texts must stay unique)
//         <date>-real-word.jsonl    pairs whose wrong word is a real English word (ad -> add); old is the text after
//                                   the corrections file, so the file can be applied after it
//         <date>-rejected.jsonl     candidates the model (or the hesitation rule) found to hold no typo, with a kind
//         <date>-unverified.jsonl   candidates the model has not answered yet, with the checker's proposal
//         <date>-stats.json         the counts and the miss estimate of the sample
// A pair the model wrote is dropped when it only changes case, removes or adds a word (grammar), or touches a
// hesitation word (um, er) or a deliberate informal spelling (da, ya, pls).
import {readFileSync, writeFileSync, readdirSync, statSync, existsSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {blocks} from './diff.mjs'
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..'), OUT = join(here, '..')
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i]
const date = named.date ?? '2026-11-28'
const spellDir = resolve(named.spell ?? join(root, '../symbolic-spell'))
const {damerauLevenshtein: dl} = await import(join(spellDir, 'src/distance.mjs'))
const readJsonl = f => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)) : []
// deliberate informal spellings (not typos)
const DELIBERATE = new Set(['da','ya','u','ur','r','n','y','pls','plz','thx','ta','wanna','gonna','gotta','lemme','gimme','kinda','sorta','dunno','cuz','coz','tho','thru','nite','luv','ppl','msg','pic','pics','med','approx','incl','ok','okay','k','yep','yup','nope','bc','b4','2','4'])
const dict = new Set(readFileSync(join(spellDir, '.cache/spell/english.txt'), 'utf8').split('\n').map(w => w.trim()).filter(w => w && w === w.toLowerCase())) // common words only: capitalised entries are names and abbreviations
const SHORT = new Set(['a','i','am','an','as','at','be','by','do','go','he','hi','if','in','is','it','me','my','no','of','oh','ok','on','or','so','to','up','us','we','ad','ax','ox','pa','ma','ow','yo','ye','eh','ah','uh','um','hm'])
const isWord = w => { const l = w.toLowerCase(); return l.length <= 2 ? SHORT.has(l) : dict.has(l) }
const HES = new Set(["um","umm","uh","uhh","uhm","er","erm","hm","hmm","ah","oh","mm","eh"]); const hes = {test: w => HES.has(String(w).toLowerCase())}
// every message text of syntax/train/ (first cell of every record)
const csvFiles = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? csvFiles(p) : n.endsWith('.csv') ? [p] : [] })
function firstCells(text) {
  const out = []; let cell = '', q = false, col = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { if (col === 0) cell += '"'; i++ } else q = false } else if (col === 0) cell += c }
    else if (c === '"') q = true
    else if (c === ',') { if (col === 0) out.push(cell); col++ }
    else if (c === '\n') { if (col === 0) out.push(cell.replace(/\r$/u, '')); col = 0; cell = '' }
    else if (col === 0) cell += c
  }
  return out.slice(1)
}
const texts = new Set(csvFiles(join(root, 'syntax/train')).flatMap(f => firstCells(readFileSync(f, 'utf8'))))

// a block that changes word boundaries, split into its smallest parts: a word edit at either end that the space
// change does not need is its own pair ("ofthe roundd" -> "of the round" gives "ofthe" -> "of the" and "roundd" -> "round")
function peel(original, final, A, B) {
  const unit = (a, b) => ({wrong: original.slice(a[0].s, a.at(-1).e), right: final.slice(b[0].s, b.at(-1).e), s: a[0].s, e: a.at(-1).e, rs: b[0].s, re: b.at(-1).e})
  const joined = xs => xs.map(x => x.t.toLowerCase()).join('')
  const whole = dl(joined(A), joined(B))
  if (A.length > 1 && B.length > 1) {
    if (dl(A.at(-1).t.toLowerCase(), B.at(-1).t.toLowerCase()) + dl(joined(A.slice(0, -1)), joined(B.slice(0, -1))) <= whole)
      return [...peel(original, final, A.slice(0, -1), B.slice(0, -1)), unit(A.slice(-1), B.slice(-1))]
    if (dl(A[0].t.toLowerCase(), B[0].t.toLowerCase()) + dl(joined(A.slice(1)), joined(B.slice(1))) <= whole)
      return [unit(A.slice(0, 1), B.slice(0, 1)), ...peel(original, final, A.slice(1), B.slice(1))]
  }
  return [unit(A, B)]
}
// judge one (original, final): accepted pairs {wrong,right,s,e,rs,re,real}, rejected pairs with reason
function judge(original, final) {
  const acc = [], rej = []
  if (final === 'no typo' || final === original) return {acc, rej}
  for (const b of blocks(original, final)) {
    if (!b.na || !b.nb) { rej.push({wrong: b.wrong, right: b.right, why: b.na ? 'word removed' : 'word added'}); continue }
    const joinedA = b.A.map(x => x.t).join('').toLowerCase(), joinedB = b.B.map(x => x.t).join('').toLowerCase()
    let units
    const perToken = b.na === b.nb ? b.A.reduce((sum, x, i) => sum + dl(x.t.toLowerCase(), b.B[i].t.toLowerCase()), 0) : Infinity
    if (b.na === b.nb && joinedA !== joinedB && (b.na === 1 || perToken <= dl(joinedA, joinedB))) units = b.A.map((x, i) => ({wrong: x.t, right: b.B[i].t, s: x.s, e: x.e, rs: b.B[i].s, re: b.B[i].e}))
    else units = peel(original, final, b.A, b.B)
    for (const u of units) {
      const wt = u.wrong.split(/\s+/)
      if (u.wrong === u.right) continue
      if (u.wrong.toLowerCase() === u.right.toLowerCase()) { rej.push({...u, why: 'case only'}); continue }
      if (wt.some(w => hes.test(w))) { rej.push({...u, why: 'hesitation word'}); continue }
      if (wt.some(w => DELIBERATE.has(w.toLowerCase()))) { rej.push({...u, why: 'deliberate informal spelling'}); continue }
      if (/[\s]/.test(u.wrong) || /\s/.test(u.right)) { u.real = wt.every(isWord) && u.wrong.replace(/\s+/g, '').toLowerCase() !== u.right.replace(/\s+/g, '').toLowerCase(); u.boundary = true }
      else u.real = isWord(u.wrong)
      acc.push(u)
    }
  }
  return {acc, rej}
}
function build(original, final, pairs) {
  let out = '', at = 0
  for (const p of [...pairs].sort((x, y) => x.s - y.s)) { out += original.slice(at, p.s) + final.slice(p.rs, p.re); at = p.e }
  return out + original.slice(at)
}
const kindOf = (old, c) => {
  const w = c.original
  if (/\d/.test(w)) return 'code, number or unit'
  const q = old.match(/["“'‘][^"”'’]+["”'’]/g) ?? []; if (q.some(s => s.includes(w))) return 'quoted text'
  if (/^\p{Lu}/u.test(w) && old.indexOf(w) > 0) return 'name or label'
  if (hes.test(w)) return 'hesitation word'
  if (isWord(w.split(/\s+/)[0]) && w.split(/\s+/).every(isWord)) return 'real word (dictionary)'
  if (w.length <= 3) return 'short word or abbreviation'
  return 'other (rare/foreign word, grammar form, name in lower case)'
}

const cands = readJsonl(join(OUT, `${date}-candidates.jsonl`)), byOld = new Map(cands.map(c => [c.old, c]))
const answers = new Map(readJsonl(join(OUT, `${date}-model-answers.jsonl`)).map(a => [a.old, a.final]))
const corrections = [], realWord = [], rejected = [], unverified = []
const stats = {candidates: cands.length, ruledHesitation: 0, answered: 0, verified: 0, rejected: 0, realWordOnly: 0, mixedRealWord: 0, partial: 0, modelDiffersFromChecker: 0, rejectedPairs: {}}
// a candidate whose every change only touches a hesitation word (um -> umm) needs no model
const onlyHesitation = c => c.corrections.every(([o, r]) => hes.test(o) || hes.test(r))
{
  const rows = []
  for (const c of cands) {
    if (onlyHesitation(c)) { stats.ruledHesitation++; rejected.push({old: c.old, proposed: c.proposed, kind: 'hesitation word (rule)'}); continue }
    if (!answers.has(c.old)) { unverified.push(c); continue }
    rows.push({original: c.old, proposed: c.proposed})
  }
  const ans = new Map(rows.map((r, n) => [n, answers.get(r.original)]))
  rows.forEach((r, n) => r.n = n)
  for (const r of rows) {
    const final = ans.get(r.n)
    stats.answered++
    const {acc, rej} = judge(r.original, final)
    for (const x of rej) stats.rejectedPairs[x.why] = (stats.rejectedPairs[x.why] ?? 0) + 1
    const good = acc.filter(p => !p.real), real = acc.filter(p => p.real)
    if (!good.length && !real.length) {
      stats.rejected++
      const c = byOld.get(r.original)
      rejected.push({old: r.original, proposed: r.proposed, kind: kindOf(r.original, {original: c.corrections[0][0]}), model: final})
      continue
    }
    if (rej.length) stats.partial++
    let base = r.original
    if (good.length) {
      const nw = build(r.original, final, good)
      corrections.push({old: r.original, new: nw, words: good.map(p => [p.wrong, p.right])})
      if (nw !== r.proposed) stats.modelDiffersFromChecker++
      stats.verified++
      base = nw
    }
    if (real.length) {
      // pairs whose wrong side is a real English word: kept apart (the owner's rule: only words that do not exist)
      const shifted = real.map(p => { const delta = good.filter(g => g.e <= p.s).reduce((s, g) => s + (g.re - g.rs) - (g.e - g.s), 0); return {...p, s: p.s + delta, e: p.e + delta} })
      realWord.push({old: base, new: build(base, final, shifted), words: real.map(p => [p.wrong, p.right]), original: r.original})
      if (good.length) stats.mixedRealWord++; else stats.realWordOnly++
    }
  }
}
// collisions: a new text that is already another message (not itself corrected away), or two corrections giving one text
const olds = new Set(corrections.map(c => c.old)), seen = new Map(), collisions = [], clean = []
for (const c of corrections) {
  if ((texts.has(c.new) && !olds.has(c.new)) || seen.has(c.new)) collisions.push({...c, collidesWith: seen.get(c.new) ?? c.new})
  else { seen.set(c.new, c.old); clean.push(c) }
}
stats.collisions = collisions.length
stats.unverified = unverified.length
// kinds of the unverified candidates, from the checker's proposal alone
const ukinds = {}
for (const c of unverified) {
  const k = texts.has(c.proposed) ? 'proposal is already another message (a typo copy of it)' : c.corrections.some(([o]) => /\d/.test(o)) ? 'touches a code or number'
    : c.corrections.some(([o], i) => /^\p{Lu}/u.test(o) && c.old.indexOf(o) > 0) ? 'touches a capitalised word (name or label?)'
    : c.corrections.some(([, , op]) => op !== 'edit') ? 'space or real-word change (split, merge, shift, real_word)'
    : c.corrections.every(([o]) => !o.split(/\s+/).every(isWord)) ? 'non-word edited to a word' : 'real word edited (likely false alarm)'
  ukinds[k] = (ukinds[k] ?? 0) + 1
}
stats.unverifiedKinds = ukinds
stats.boundary = clean.filter(c => c.words.some(([w, r]) => /\s/.test(w) || /\s/.test(r))).length
stats.corrections = clean.length
const kinds = {}; for (const r of rejected) kinds[r.kind] = (kinds[r.kind] ?? 0) + 1
stats.rejectedKinds = kinds
const pairs = new Map(); for (const c of clean) for (const [w, r] of c.words) pairs.set(w + ' -> ' + r, (pairs.get(w + ' -> ' + r) ?? 0) + 1)
stats.distinctPairs = pairs.size
const j = a => a.map(x => JSON.stringify(x)).join('\n') + (a.length ? '\n' : '')
writeFileSync(`${OUT}/${date}-corrections.jsonl`, j(clean.map(({old, new: n, words}) => ({old, new: n, words}))))
writeFileSync(`${OUT}/${date}-collisions.jsonl`, j(collisions))
writeFileSync(`${OUT}/${date}-real-word.jsonl`, j(realWord))
writeFileSync(`${OUT}/${date}-rejected.jsonl`, j(rejected))
writeFileSync(`${OUT}/${date}-unverified.jsonl`, j(unverified.map(({old, proposed, corrections}) => ({old, proposed, corrections}))))

// miss estimate from the sample
const miss = {population: texts.size - cands.length, rows: 0, withTypo: 0, realWordOnly: 0, examples: []}
for (const r of readJsonl(join(OUT, `${date}-sample-answers.jsonl`))) {
  {
    const f = r.final
    miss.rows++
    const {acc} = judge(r.text, f)
    if (acc.some(p => !p.real)) { miss.withTypo++; miss.examples.push({text: r.text, words: acc.filter(p => !p.real).map(p => [p.wrong, p.right])}) }
    else if (acc.length) { miss.realWordOnly++; miss.examples.push({text: r.text, words: acc.map(p => [p.wrong, p.right]), real: true}) }
  }
}
writeFileSync(`${OUT}/${date}-stats.json`, JSON.stringify({stats, miss, topPairs: [...pairs].sort((a, b) => b[1] - a[1]).slice(0, 40)}, null, 2))
console.log(JSON.stringify({stats, miss: {...miss, examples: miss.examples.length}}, null, 2))
