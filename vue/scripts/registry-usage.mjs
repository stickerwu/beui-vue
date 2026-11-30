import { relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { parse } from 'vue/compiler-sfc'
import { registryTargetRoot } from './registry-imports.mjs'
import { registryExports } from './registry-source.mjs'

const sourceDir = fileURLToPath(new URL('../packages/ui/src/', import.meta.url))

/** Keep the full demo composition usable before an install slug ships in npm. */
export function registryUsage(source) {
  const bindings = registryExports(fileURLToPath(new URL('../packages/ui/src/index.ts', import.meta.url)))
  const { descriptor } = parse(source)
  const edits = []
  const files = new Set()
  for (const block of [descriptor.script, descriptor.scriptSetup]) {
    if (!block) continue
    const code = ts.createSourceFile('Usage.ts', block.content, ts.ScriptTarget.Latest, true)
    for (const statement of code.statements) {
      if (!ts.isImportDeclaration(statement) || statement.moduleSpecifier.text !== 'beui-vue') continue
      const clause = statement.importClause
      if (clause?.name || !clause?.namedBindings || !ts.isNamedImports(clause.namedBindings)) {
        throw Error('Registry usage requires named imports from beui-vue')
      }
      const imports = clause.namedBindings.elements.map(element => {
        const publicName = element.propertyName?.text ?? element.name.text
        const binding = bindings.get(publicName)
        if (!binding) throw Error(`Registry usage cannot resolve beui-vue export ${publicName}`)
        const local = element.name.text
        const name = binding.name === 'default' ? local : binding.name === '*' ? `* as ${local}`
          : `{ ${binding.name === local ? local : `${binding.name} as ${local}`} }`
        const path = relative(sourceDir, binding.file).split(sep).join('/')
        files.add(path)
        return `import ${clause.isTypeOnly || element.isTypeOnly ? 'type ' : ''}${name} from '@/${registryTargetRoot}/${path.replace(/\.ts$/, '')}'`
      })
      const offset = block.loc.start.offset
      edits.push({start: offset + statement.getStart(code), end: offset + statement.end, text: imports.join('\n')})
    }
  }
  for (const {start, end, text} of edits.sort((a, b) => b.start - a.start)) {
    source = source.slice(0, start) + text + source.slice(end)
  }
  return { source, files: [...files] }
}
