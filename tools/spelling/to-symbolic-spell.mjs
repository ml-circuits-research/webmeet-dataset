// Appends the (mistake, correct) pairs of a corrections file to the dataset of symbolic-spell, then runs its `npm test`.
//
//   node tools/spelling/to-symbolic-spell.mjs [--file a.jsonl,b.jsonl]
//        [--spell ../symbolic-spell] [--eval-share 0.2] [--dry]
//
// --file defaults to 2026-11-28-corrections.jsonl and 2026-11-28-collisions.jsonl (a correction that is not applied to the
// dataset because its text already exists is still a true pair). Each correction {old, new} gives mistake=old, correct=new. symbolic-spell keeps dataset/train/ and
// dataset/eval/ disjoint by target sentence (`npm test` checks it, lower-cased and trimmed), so a pair goes:
//   - to dataset/eval/webmeet-utterances.csv when its target is already a target of dataset/eval/;
//   - to dataset/train/webmeet-corrections.csv when its target is already a target of dataset/train/;
//   - otherwise by a stable hash of the target: --eval-share of the targets (default 0.2) to eval, the rest to train.
// A pair already present in either folder is not added again. No language model.
import {existsSync, readFileSync, readdirSync, writeFileSync, appendFileSync} from 'node:fs'
import {dirname, join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2), named = {}
let dry = false
for (let i = 0; i < args.length; i++) { if (args[i] === '--dry') dry = true; else if (args[i].startsWith('--')) named[args[i].slice(2)] = args[++i] }
const inputs = (named.file ? named.file.split(',') : ['2026-11-28-corrections.jsonl', '2026-11-28-collisions.jsonl'].map(f => join(here, f))).map(f => resolve(f)).filter(f => existsSync(f))
const spell = resolve(named.spell ?? join(here, '../../../symbolic-spell'))
const evalShare = Number(named['eval-share'] ?? 0.2)
const evalFile = join(spell, 'dataset/eval/webmeet-utterances.csv'), trainFile = join(spell, 'dataset/train/webmeet-corrections.csv')

const {parseCsv} = await import(join(spell, 'src/csv.mjs'))
const pairsOf = path => parseCsv(readFileSync(path, 'utf8')).slice(1).filter(r => r.length >= 2).map(([m, c]) => [m, c])
const folder = name => readdirSync(join(spell, 'dataset', name)).filter(f => f.endsWith('.csv')).flatMap(f => pairsOf(join(spell, 'dataset', name, f)))
const key = s => s.trim().toLowerCase()
const train = folder('train'), evals = folder('eval')
const trainTargets = new Set(train.map(([, c]) => key(c))), evalTargets = new Set(evals.map(([, c]) => key(c)))
const known = new Set([...train, ...evals].map(([m, c]) => m + '\u0000' + c))

const cell = v => /[",\r\n]/u.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v
const toEval = [], toTrain = []
for (const line of inputs.flatMap(f => readFileSync(f, 'utf8').split('\n')).filter(l => l.trim())) {
  const {old, new: correct} = JSON.parse(line)
  if (known.has(old + '\u0000' + correct)) continue
  known.add(old + '\u0000' + correct)
  const t = key(correct)
  const goesToEval = evalTargets.has(t) ? true : trainTargets.has(t) ? false
    : createHash('sha256').update(t).digest().readUInt32BE(0) / 2 ** 32 < evalShare
  ;(goesToEval ? toEval : toTrain).push(cell(old) + ',' + cell(correct) + '\n')
  ;(goesToEval ? evalTargets : trainTargets).add(t)
}
console.log(JSON.stringify({eval: toEval.length, train: toTrain.length, evalFile, trainFile, dry}))
if (dry) process.exit(0)
const ensureNewline = path => { const s = readFileSync(path, 'utf8'); if (s && !s.endsWith('\n')) appendFileSync(path, '\n') }
if (toEval.length) { ensureNewline(evalFile); appendFileSync(evalFile, toEval.join('')) }
if (toTrain.length) {
  if (!existsSync(trainFile)) writeFileSync(trainFile, 'mistake,correct\n'); else ensureNewline(trainFile)
  appendFileSync(trainFile, toTrain.join(''))
}
const test = spawnSync('npm', ['test'], {cwd: spell, encoding: 'utf8'})
process.stdout.write(test.stdout.split('\n').filter(l => /^# (tests|pass|fail)|^not ok/u.test(l)).join('\n') + '\n')
console.log(`npm test exit ${test.status}`)
process.exitCode = test.status
