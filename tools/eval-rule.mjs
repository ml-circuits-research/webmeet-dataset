// The one train/eval rule of the dataset (README.md, "Train and eval"): a path with a folder named `eval` is
// evaluation data and never reaches training; a path with a folder named `legacy` (legacy/, kept for history) never
// reaches training either, and is read only by the reference sources the README lists. soplang-nlu applies the same
// rule in lib/dataset-paths.mjs.
//   import {isEvalPath, isLegacyPath, notForTraining, evalDirs, legacyDirs, trainingOnly} from './eval-rule.mjs'
import {existsSync, readdirSync, statSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** True for a path with a folder named `eval`. */
export const isEvalPath = path => String(path).split(/[\\/]/u).includes('eval')
/** True for a path with a folder named `legacy`: kept for history, never training data. */
export const isLegacyPath = path => String(path).split(/[\\/]/u).includes('legacy')
/** True for a path that never reaches training: evaluation data or legacy data. */
export const notForTraining = path => isEvalPath(path) || isLegacyPath(path)
/** The paths given, after a check that none is evaluation or legacy data; throws otherwise. */
export function trainingOnly(...paths) {
  for (const path of paths.flat()) {
    if (isEvalPath(path)) throw Error(`evaluation data may not be read for training: ${path}`)
    if (isLegacyPath(path)) throw Error(`legacy data may not be read for training: ${path}`)
  }
  return paths.length === 1 ? paths[0] : paths.flat()
}
/** Every folder with the given name in the dataset (imported/ and .git left out; not entered). */
function dirsNamed(wanted, base) {
  const out = []
  const visit = dir => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name)
      if (name === '.git' || name === 'imported' || !statSync(path).isDirectory()) continue
      if (name === wanted) out.push(path); else visit(path)
    }
  }
  if (existsSync(base)) visit(base)
  return out
}
/** Every folder named `eval` in the dataset (imported/ and .git left out). */
export const evalDirs = (base = root) => dirsNamed('eval', base)
/** Every folder named `legacy` in the dataset (imported/ and .git left out): only the top-level legacy/ is expected. */
export const legacyDirs = (base = root) => dirsNamed('legacy', base)
