import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const revision = '321394f86e9757b3f5a0166313bd11cce2021b92'
const repository = fileURLToPath(new URL('../../', import.meta.url))
const destination = new URL('../packages/ui/src/charts/models/', import.meta.url)
const models = ['treemap', 'sankey-chart', 'liquidity-heatmap', 'volume-profile']
await mkdir(destination, { recursive: true })
for (const slug of models) {
  const source = `components/charts/${slug}/model.ts`
  const content = execFileSync('git', ['show', `${revision}:${source}`], { cwd: repository, encoding: 'utf8' })
  const output = new URL(`${slug}.ts`, destination)
  if (process.argv.includes('--check')) {
    const current = (await readFile(output, 'utf8')).replaceAll('\r\n', '\n')
    if (current !== content) throw new Error(`${slug} differs from its pinned upstream model`)
  } else {
    await writeFile(output, content)
  }
}
