// Keeps the repository in step with the beui-vue npm package.
//
// A CHANGELOG release heading reads `## <version> - <YYYY-MM-DD>`: the UTC day npm recorded for
// that publish, or the planned day while npm has not seen the version. Without flags this checks
// the file offline; `--release` (run by release-gate before publishing) also requires the package
// version to be dated, with nothing left Unreleased.
//
// `--sync`, run after a release, rewrites those days from the registry and points
// published-api.mjs at the commit npm's provenance records for the `latest` version, the one
// `npm install beui-vue` installs, so the docs show npm usage for everything that release ships.
// A prerelease under `next` gets its CHANGELOG date but leaves the docs on `latest`, and so does
// a package that has no `latest` release yet.
import { execFileSync } from 'node:child_process'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const changelogFile = new URL('../packages/ui/CHANGELOG.md', import.meta.url)
const packageFile = new URL('../packages/ui/package.json', import.meta.url)
const publishedFile = new URL('./published-api.mjs', import.meta.url)
const headingPattern = /^## (?:(Unreleased)|(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)(?: - (\d{4}-\d{2}-\d{2}))?)$/
const headingLines = /^## .*$/gm

function parseHeading(line) {
  const match = headingPattern.exec(line)
  if (!match) throw Error(`CHANGELOG heading must be "## Unreleased" or "## <version> - <YYYY-MM-DD>": ${line}`)
  const date = match[3]
  // new Date() rolls 2026-02-31 over to March and gives no time at all for month 13.
  const day = date && new Date(`${date}T00:00:00Z`)
  if (day && (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date)) throw Error(`CHANGELOG heading has no such day: ${line}`)
  return { unreleased: Boolean(match[1]), version: match[2], date }
}

export async function checkChangelog({ release = false } = {}) {
  const { version } = JSON.parse(await readFile(packageFile, 'utf8'))
  const headings = (await readFile(changelogFile, 'utf8')).match(headingLines)?.map(parseHeading) ?? []
  if (headings.slice(1).some(heading => heading.unreleased)) throw Error('Only the first CHANGELOG section can be Unreleased')
  const released = headings.filter(heading => !heading.unreleased)
  const versions = released.map(heading => heading.version)
  const repeated = versions.find((item, index) => versions.indexOf(item) !== index)
  if (repeated) throw Error(`CHANGELOG lists ${repeated} twice`)
  if (versions[0] !== version) throw Error(`The newest CHANGELOG release is ${versions[0]}, but packages/ui/package.json is ${version}`)
  if (release && headings[0].unreleased) throw Error(`Move the Unreleased CHANGELOG notes under ${version} before publishing`)
  if (release && !released[0].date) throw Error(`Date the CHANGELOG heading: ## ${version} - YYYY-MM-DD`)
  return version
}

async function registry(path) {
  const response = await fetch(`https://registry.npmjs.org/${path}`)
  if (!response.ok) throw Error(`npm registry answered ${response.status} for ${path}`)
  return response.json()
}

// Each sync step returns a file's new text and what changed; main writes only after every step
// succeeds. A file is replaced whole through a temporary file, so a write that stops partway leaves
// it as it was, and running --sync again finishes the job.
async function syncDates(time) {
  const changes = []
  const text = (await readFile(changelogFile, 'utf8')).replace(headingLines, line => {
    const { version } = parseHeading(line)
    if (!version || !time[version]) return line
    const synced = `## ${version} - ${time[version].slice(0, 10)}`
    if (synced !== line) changes.push(`CHANGELOG: ${line} -> ${synced}`)
    return synced
  })
  return { file: changelogFile, text, changes }
}

async function syncPublishedSource(name, version) {
  const { attestations = [] } = await registry(`-/npm/v1/attestations/${name}@${version}`)
  const commit = attestations
    .map(item => JSON.parse(Buffer.from(item.bundle.dsseEnvelope.payload, 'base64')).predicate?.buildDefinition?.resolvedDependencies?.[0]?.digest?.gitCommit)
    .find(Boolean)
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw Error(`npm records no provenance commit for ${name}@${version}`)
  try {
    execFileSync('git', ['cat-file', '-e', `${commit}^{commit}`], { stdio: 'ignore' })
  } catch {
    throw Error(`${name}@${version} was built from ${commit}, which this clone does not have; run git fetch first`)
  }
  const source = await readFile(publishedFile, 'utf8')
  const replacements = [
    [/^\/\/ Source snapshot bundled with the public beui-vue .+ release\.$/m, `// Source snapshot bundled with the public beui-vue ${version} release.`],
    [/^export const publishedRef = '[0-9a-f]{40}'$/m, `export const publishedRef = '${commit}'`],
    [/^export const publishedVersion = '[^']+'$/m, `export const publishedVersion = '${version}'`],
  ]
  let next = source
  for (const [pattern, line] of replacements) {
    if (!pattern.test(next)) throw Error(`published-api.mjs no longer has a line matching ${pattern}`)
    next = next.replace(pattern, line)
  }
  return { file: publishedFile, text: next, changes: next === source ? [] : [`published-api.mjs: ${name}@${version} from ${commit}; rebuild the docs`] }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--sync')) {
    const { name } = JSON.parse(await readFile(packageFile, 'utf8'))
    const { time = {}, 'dist-tags': tags = {} } = await registry(name)
    const steps = [await syncDates(time), ...tags.latest ? [await syncPublishedSource(name, tags.latest)] : []].filter(step => step.changes.length)
    for (const { file, text } of steps) {
      const temporary = new URL(`${file.href}.sync-${process.pid}`)
      await writeFile(temporary, text)
      await rename(temporary, file)
    }
    const changes = steps.flatMap(step => step.changes)
    console.log(changes.length ? changes.join('\n') : 'Already in step with npm')
    if (!tags.latest) console.log(`npm has no latest release of ${name}, so the docs keep their published source`)
    const { version } = JSON.parse(await readFile(packageFile, 'utf8'))
    if (!time[version]) console.log(`${version} is not on npm yet, so its CHANGELOG heading keeps the planned date`)
  }
  const version = await checkChangelog({ release: process.argv.includes('--release') })
  console.log(`CHANGELOG matches beui-vue ${version}`)
}
