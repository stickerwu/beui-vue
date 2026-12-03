import { execFileSync } from 'node:child_process'
import { relative } from 'node:path'
import ts from 'typescript'
import { parse as parseSfc } from 'vue/compiler-sfc'
import { vueApi } from './vue-api.mjs'

// Source snapshot bundled with the public beui-vue 0.3.2 release.
export const publishedRef = '434eacafaa4b0b197995a3b017a545f15aed6d99'
export const publishedVersion = '0.3.2'

export function publishedInstallSlugs() {
  const repo = new URL('../../', import.meta.url)
  const catalog = execFileSync('git', ['show', `${publishedRef}:vue/catalog.json`], {cwd: repo, encoding: 'utf8'})
  return new Set(JSON.parse(catalog).entries.map(entry => entry.slug))
}

export function publishedApi(repo) {
  const git = (...args) => execFileSync('git', args, {cwd: repo, encoding: 'utf8'})
  const pathOf = file => relative(repo, file).replaceAll('\\', '/')
  const names = new Set(git('ls-tree', '--full-tree', '-r', '--name-only', publishedRef, '--', 'vue/packages/ui/src').trim().split(/\r?\n/))
  const sources = new Map()
  const files = {
    exists: file => names.has(pathOf(file)),
    read(file) {
      const path = pathOf(file)
      if (!sources.has(path)) sources.set(path, git('show', `${publishedRef}:${path}`))
      return sources.get(path)
    },
  }
  const apis = new Map()
  function read(file) {
    if (!apis.has(file)) {
      const api = vueApi(file, files)
      api.hasDefaultSlot = api.slots.some(slot => slot.name === 'default') || /<slot(?![^>]*\bname=)[\s/>]/.test(files.read(file))
      apis.set(file, api)
    }
    return apis.get(file)
  }
  return {exists: files.exists, read}
}

/** Keep the live preview's opt-in sound while making the npm copy target the published API. */
export function npmUsage(source, supportsSound) {
  const {descriptor} = parseSfc(source)
  const {template} = descriptor
  if (!template?.ast || !/\bsound\b/.test(template.content)) return source
  const imports = new Map()
  for (const script of [descriptor.script, descriptor.scriptSetup]) {
    if (!script) continue
    const code = ts.createSourceFile('Usage.ts', script.content, ts.ScriptTarget.Latest, true)
    for (const statement of code.statements) {
      if (!ts.isImportDeclaration(statement) || statement.moduleSpecifier.text !== 'beui-vue') continue
      const bindings = statement.importClause?.namedBindings
      if (!bindings || !ts.isNamedImports(bindings)) continue
      for (const {name, propertyName} of bindings.elements) imports.set(name.text, propertyName?.text ?? name.text)
    }
  }
  const removals = []
  function walk(node) {
    const name = imports.get(node.tag)
    if (name && !supportsSound(name)) {
      for (const prop of node.props) {
        if (prop.name !== 'sound' && !(prop.name === 'bind' && prop.arg?.isStatic && prop.arg.content === 'sound')) continue
        const {start, end} = prop.loc
        removals.push([start.offset - 1, end.offset])
      }
    }
    for (const child of node.children ?? []) walk(child)
  }
  walk(template.ast)
  for (const [start, end] of removals.sort(([a], [b]) => b - a)) {
    source = source.slice(0, start) + source.slice(end)
  }
  return source
}
