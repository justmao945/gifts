import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { projectBuildOptions, projectPlugin, splitBuildOutput } from './projectCore.mjs'

/**
 * Builds every Gift (gifts/<id>/, sources at the top level) into dist/<id>.json =
 * { files, js, css }, the bundle the Craft app downloads and installs. Sources are bundled
 * under their installed workspace paths: main.tsx becomes src/main.tsx, the Gift entry.
 * dist/catalog.json is the catalog as the app serves it.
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
  const work = `${ROOT}gifts/${id}`
  try {
    if (!(await stat(`${work}/main.tsx`)).isFile()) return
  } catch {
    return
  }
  // Repo layout is flat; the bundle carries the installed Gift's workspace paths.
  const files = await readWorkspace(work, 'src/')
  const output = await build({ ...projectBuildOptions, entryPoints: [ENTRY], plugins: [projectPlugin(files)] })
  const { js, css } = splitBuildOutput(output.outputFiles)
  await mkdir(`${ROOT}dist`, { recursive: true })
  await writeFile(`${ROOT}dist/${id}.json`, JSON.stringify({ files, js, css }))
  return id
}

const catalog = JSON.parse(await readFile(`${ROOT}catalog.json`, 'utf8'))
const entries = await readdir(`${ROOT}gifts`, { withFileTypes: true })
const bundled = (await Promise.all(entries.filter((entry) => entry.isDirectory()).map((entry) => bundleWork(entry.name))))
  .filter((id) => id !== undefined).sort()
const listed = catalog.works.map((work) => work.id).sort()
if (JSON.stringify(bundled) !== JSON.stringify(listed)) {
  throw new Error(`catalog.json lists [${listed}] but gifts/ builds [${bundled}]`)
}
await writeFile(`${ROOT}dist/catalog.json`, JSON.stringify(catalog, null, 2) + '\n')
console.log(`Works: ${bundled.join(', ') || 'none'}`)
