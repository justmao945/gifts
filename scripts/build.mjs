import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { projectBuildOptions, projectPlugin, splitBuildOutput } from './projectCore.mjs'

/**
 * Builds every work (works/<id>/workspace) into dist/<id>.json = { files, js, css }, the bundle
 * the Craft app downloads and installs. dist/catalog.json is the catalog as the app serves it.
 * dist/ is committed: CI verifies a push leaves it unchanged, so a PR that edits sources must
 * include the rebuilt bundles. A work that does not compile fails the build.
 */
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const ENTRY = 'src/main.tsx'

async function readWorkspace(directory, prefix = '') {
  const files = {}
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`
    if (entry.isDirectory()) Object.assign(files, await readWorkspace(path, `${prefix}${entry.name}/`))
    else if (entry.isFile()) files[`${prefix}${entry.name}`] = await readFile(path, 'utf8')
  }
  return files
}

async function bundleWork(id) {
  const work = `${ROOT}works/${id}`
  try {
    if (!(await stat(`${work}/workspace/${ENTRY}`)).isFile()) return
  } catch {
    return
  }
  const files = await readWorkspace(`${work}/workspace`)
  const output = await build({ ...projectBuildOptions, entryPoints: [ENTRY], plugins: [projectPlugin(files)] })
  const { js, css } = splitBuildOutput(output.outputFiles)
  await mkdir(`${ROOT}dist`, { recursive: true })
  await writeFile(`${ROOT}dist/${id}.json`, JSON.stringify({ files, js, css }))
  return id
}

const catalog = JSON.parse(await readFile(`${ROOT}catalog.json`, 'utf8'))
const entries = await readdir(`${ROOT}works`, { withFileTypes: true })
const bundled = (await Promise.all(entries.filter((entry) => entry.isDirectory()).map((entry) => bundleWork(entry.name))))
  .filter((id) => id !== undefined).sort()
const listed = catalog.works.map((work) => work.id).sort()
if (JSON.stringify(bundled) !== JSON.stringify(listed)) {
  throw new Error(`catalog.json lists [${listed}] but works/ builds [${bundled}]`)
}
await writeFile(`${ROOT}dist/catalog.json`, JSON.stringify(catalog, null, 2) + '\n')
console.log(`Works: ${bundled.join(', ') || 'none'}`)
