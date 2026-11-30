export const registryTargetRoot = 'components/beui'
const copiedRoot = `@/${registryTargetRoot}`
export const copiedStyles = `import '${copiedRoot}/styles.css'`

/** The CLI copies the library's folder structure. Vue SFCs use default exports. */
export function copiedImport(name, sourcePath) {
  const isScript = sourcePath.endsWith('.ts')
  const binding = isScript ? `{ ${name} }` : name
  return `import ${binding} from '${copiedRoot}/${sourcePath.replace(/\.ts$/, '')}'`
}
