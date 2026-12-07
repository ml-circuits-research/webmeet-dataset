// The one train/eval rule of the dataset (README.md, "Train and eval"): a path with a folder named `eval` is
// evaluation data and never reaches training. soplang-nlu applies the same rule in lib/dataset-paths.mjs.
//   import {isEvalPath, evalDirs, trainingOnly} from './eval-rule.mjs'
import {existsSync, readdirSync, statSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** True for a path with a folder named `eval`. */
export const isEvalPath = path => String(path).split(/[\\/]/u).includes('eval')
/** The paths given, after a check that none is evaluation data; throws otherwise. */
export function trainingOnly(...paths) {
  for (const path of paths.flat()) if (isEvalPath(path)) throw Error(`evaluation data may not be read for training: ${path}`)
  return paths.length === 1 ? paths[0] : paths.flat()
}
/** Every folder named `eval` in the dataset (imported/ and .git left out). */
export function evalDirs(base = root) {
  const out = []
  const visit = dir => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name)
      if (name === '.git' || name === 'imported' || !statSync(path).isDirectory()) continue
      if (name === 'eval') out.push(path); else visit(path)
    }
  }
  if (existsSync(base)) visit(base)
  return out
}
