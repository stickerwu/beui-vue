import { execFileSync } from 'node:child_process'

// The fork vendors these two directories verbatim. Their Git trees are available
// in the fork's history even when CI has never fetched the upstream commit.
// Refresh all three IDs with: git rev-parse upstream/main upstream/main:lib upstream/main:components
export const baseline = 'bffc0da755c457d11f620295d39765831bacd8b6'
const trees = {
  lib: '070a8c7f97f82a95cfe30fb4dcff00f4819b063d',
  components: 'f654a96b725e70bd8fe9e662c99bc9735e67567d',
}

export function upstreamFile(path) {
  const [directory, ...parts] = path.split('/')
  const tree = trees[directory]
  if (!tree) throw Error(`Unknown upstream directory: ${directory}`)
  return execFileSync('git', ['show', `${tree}:${parts.join('/')}`], {
    cwd: new URL('../../', import.meta.url), encoding: 'utf8', maxBuffer: 1 << 28,
  })
}
