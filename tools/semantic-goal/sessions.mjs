// Build the unlabelled pool of real sessions of the semantic-goal layer from the screened real-turn pool.
//   node tools/semantic-goal/sessions.mjs --out <folder outside the dataset> [--wildchat 700] [--gsm8k 600]
// Ran on 2026-12-04. On 2026-12-07 its output was merged into the layout of the dataset (README.md): the training
// share stands in semantic-goal/train/<source>/ as rows not judged yet (empty accepted_by), the held-out share in
// semantic-goal/eval/<source>/ with origin real-pending-eval. Those folders also hold judged rows, so this tool never
// writes them: it writes <out>/train/<source>/ and <out>/eval/<source>/, to be compared or merged by text.
// Input (read only): syntax/train/general/real-turns-pending/<source>/*.csv.pending (n, text, source_id, group_id), and
// imported/_downloads/oasst2/2023-11-05_oasst2_ready.messages.jsonl.gz for the parent of each OpenAssistant message.
// Output: <out>/train/<source>/NNNN.csv and <out>/eval/<source>/NNNN.csv,
// columns context,input,source_id, at most 100 rows per file, with the source's ATTRIBUTION.md and LICENSE. Both folders are rewritten on every run.
//   Sessions. oasst2: the prompter (user) messages of one conversation tree; a row's context is the earlier user
//     turns of its thread (root to the message), joined by a blank line, oldest first. A row is kept only when every
//     earlier user turn of its thread is in the pool, so a thread ends at its first missing turn. wildchat: the pool
//     holds only the first user turn of each conversation, so a session is one row with an empty context. gsm8k: one
//     problem is one row with an empty context.
//   Size. Every oasst2 session the pool gives; wildchat and gsm8k sessions ranked by
//     SHA-256("semantic-goal-sessions\0" + session id) and the first --wildchat / --gsm8k taken.
//   Held-out evaluation share. A session whose SHA-256(session id), first 32 bits, falls below 10% of 2^32 goes to
//     eval (origin real-pending-eval). The session id is the oasst2 tree id, the wildchat conversation hash, the gsm8k row id.
//   Screening. The pool's screening is kept; a row whose text matches the `secret` pattern of
//     tools/real-turns/select.py is left out, and with it the later turns of its thread.
// Deterministic: the same pool gives the same files.
import {createHash} from 'node:crypto'
import {copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {dirname, join, relative, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {cell, csvRows} from '../rows.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const pool = join(root, 'syntax/train/general/real-turns-pending')
const oasstMessages = join(root, 'imported/_downloads/oasst2/2023-11-05_oasst2_ready.messages.jsonl.gz')
const args = process.argv.slice(2), named = {}
for (let i = 0; i < args.length; i += 2) named[args[i].replace(/^--/u, '')] = args[i + 1]
if (!named.out) { console.error('Usage: node tools/semantic-goal/sessions.mjs --out <folder outside the dataset> [--wildchat 700] [--gsm8k 600]'); process.exit(2) }
const out = resolve(named.out)
if (!relative(root, out).startsWith('..')) { console.error('--out must be outside the dataset: train/ and eval/ there hold judged rows'); process.exit(2) }
const quota = {wildchat: Number(named.wildchat ?? 700), gsm8k: Number(named.gsm8k ?? 600)}
const PER_FILE = 100, EVAL_SHARE = 0.1

// The `secret` pattern of tools/real-turns/select.py, in JavaScript syntax.
const secret = /\bsk-[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{20,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_-]{30,}|\bhf_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b[Bb]earer\s+[A-Za-z0-9._~+/-]{20,}|\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}|(?<![A-Za-z0-9])(?=[A-Za-z0-9_-]*[0-9])(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{40,}(?![A-Za-z0-9])/u

const sha = text => createHash('sha256').update(text, 'utf8').digest()
const heldOut = sessionId => sha(sessionId).readUInt32BE(0) < EVAL_SHARE * 2 ** 32
const rank = sessionId => sha('semantic-goal-sessions\0' + sessionId).toString('hex')

function readPool(source) {
  const rows = []
  for (const file of readdirSync(join(pool, source)).filter(f => f.endsWith('.csv.pending')).sort()) {
    const [header, ...body] = [...csvRows(readFileSync(join(pool, source, file), 'utf8'))]
    const at = name => header.indexOf(name)
    for (const r of body) if (r.length >= header.length) rows.push({text: r[at('text')], id: r[at('source_id')], group: r[at('group_id')]})
  }
  return rows
}

const stats = {}
// sessions: [{id, rows: [{context, input, source_id}]}]
function oasstSessions() {
  const rows = readPool('oasst2'), inPool = new Map(rows.map(r => [r.id, r]))
  const messages = new Map()
  for (const line of gunzipSync(readFileSync(oasstMessages)).toString('utf8').split('\n')) {
    if (!line) continue
    const m = JSON.parse(line)
    messages.set(m.message_id, {parent: m.parent_id, role: m.role, tree: m.message_tree_id})
  }
  const s = stats.oasst2 = {poolTurns: rows.length, secret: 0, notInDump: 0, missingEarlierTurn: 0}
  const bySession = new Map()
  for (const r of rows) {
    if (secret.test(r.text)) { s.secret++; continue }
    if (!messages.has(r.id)) { s.notInDump++; continue }
    const earlier = []
    for (let p = messages.get(r.id).parent; p && p !== 'None' && messages.has(p); p = messages.get(p).parent) {
      if (messages.get(p).role === 'prompter') earlier.unshift(p)
    }
    if (earlier.some(id => !inPool.has(id) || secret.test(inPool.get(id).text))) { s.missingEarlierTurn++; continue }
    const session = messages.get(r.id).tree
    if (!bySession.has(session)) bySession.set(session, [])
    bySession.get(session).push({depth: earlier.length, context: earlier.map(id => inPool.get(id).text).join('\n\n'), input: r.text, source_id: r.id})
  }
  return [...bySession].map(([id, list]) => ({id,
    rows: list.sort((a, b) => a.depth - b.depth || (a.source_id < b.source_id ? -1 : 1)).map(({depth, ...row}) => row)}))
    .sort((a, b) => rank(a.id) < rank(b.id) ? -1 : 1)
}

function singleTurnSessions(source) {
  const rows = readPool(source)
  const s = stats[source] = {poolTurns: rows.length, secret: 0}
  const kept = rows.filter(r => !secret.test(r.text) || (s.secret++, false))
  return kept.map(r => ({id: r.id, rows: [{context: '', input: r.text, source_id: r.id}]}))
    .sort((a, b) => rank(a.id) < rank(b.id) ? -1 : 1).slice(0, quota[source])
}

function write(folder, source, sessions) {
  const dir = join(out, folder, source)
  rmSync(dir, {recursive: true, force: true})
  mkdirSync(dir, {recursive: true})
  for (const notice of ['ATTRIBUTION.md', 'LICENSE']) copyFileSync(join(pool, source, notice), join(dir, notice))
  const rows = sessions.flatMap(s => s.rows)
  for (let i = 0; i * PER_FILE < rows.length; i++) {
    const lines = ['context,input,source_id', ...rows.slice(i * PER_FILE, (i + 1) * PER_FILE)
      .map(r => [r.context, r.input, r.source_id].map(cell).join(','))]
    writeFileSync(join(dir, String(i + 1).padStart(4, '0') + '.csv'), lines.join('\r\n') + '\r\n')
  }
  return {sessions: sessions.length, rows: rows.length, withContext: rows.filter(r => r.context).length}
}

const report = {}
for (const [source, sessions] of [['oasst2', oasstSessions()], ['wildchat', singleTurnSessions('wildchat')], ['gsm8k', singleTurnSessions('gsm8k')]]) {
  report[source] = {...stats[source],
    train: write('train', source, sessions.filter(s => !heldOut(s.id))),
    eval: write('eval', source, sessions.filter(s => heldOut(s.id)))}
}
console.log(JSON.stringify(report, null, 1))
