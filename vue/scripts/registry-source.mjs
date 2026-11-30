import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const source = fileURLToPath(new URL('../packages/ui/src', import.meta.url))
const relative = file => path.relative(source, file).split(path.sep).join('/')
const isFile = file => existsSync(file) && statSync(file).isFile()

export function resolveRelative(from, specifier) {
  const base = path.resolve(path.dirname(from), specifier)
  // Same order as Vite: the exact path, then .ts, then the directory index. `.vue` and `.css`
  // are never implicit in Vite, but accepting them keeps this resolver a superset of it.
  const hit = [base, `${base}.ts`, `${base}.vue`, `${base}.css`, path.join(base, 'index.ts'), path.join(base, 'index.vue')].find(isFile)
  if (!hit) throw Error(`${relative(from)}: cannot resolve '${specifier}'`)
  if (!hit.startsWith(source + path.sep)) throw Error(`${relative(from)}: '${specifier}' leaves packages/ui/src`)
  if (!/\.(ts|vue|css)$/.test(hit)) throw Error(`${relative(from)}: '${specifier}' is a ${path.extname(hit)} file, which the registry does not bundle`)
  return hit
}

/**
 * Public export name -> the source file and binding to import from it, following the barrels from src/index.ts
 * (`export { default as X } from './X.vue'`, `export { a, b } from './y'`, `export * from './dir'`).
 * A Vue component is exported under the name of its .vue file's default export.
 */
const exportCache = new Map()
export function registryExports(file) {
  if (exportCache.has(file)) return exportCache.get(file)
  const result = new Map()
  exportCache.set(file, result)
  if (!file.endsWith('.ts')) return result
  const sourceFile = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  for (const statement of sourceFile.statements) {
    if (ts.isExportDeclaration(statement)) {
      const target = statement.moduleSpecifier ? resolveRelative(file, statement.moduleSpecifier.text) : file
      if (!statement.exportClause) {
        for (const [name, from] of registryExports(target)) if (!result.has(name)) result.set(name, from)
      } else if (ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) result.set(element.name.text, {file: target, name: element.propertyName?.text ?? element.name.text})
      } else result.set(statement.exportClause.name.text, {file: target, name: '*'})
    } else if (statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) result.set(declaration.name.text, {file, name: declaration.name.text})
      } else if (statement.name && ts.isIdentifier(statement.name)) result.set(statement.name.text, {file, name: statement.name.text})
    }
  }
  return result
}
