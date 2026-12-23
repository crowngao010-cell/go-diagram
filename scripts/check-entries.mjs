import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'

const require = createRequire(import.meta.url)
const baseline = await readFile('tests/v19-api.txt', 'utf8')
const current = await readFile('dist/index.d.ts', 'utf8')
for (const line of baseline.split(/\r?\n/).filter(Boolean)) {
  assert.ok(current.includes(line), 'Review v1.9 export: ' + line)
}

for (const load of [require, specifier => import(specifier)]) {
  const core = await load('go-diagram/core')
  const layouts = await load('go-diagram/layouts')
  const svg = await load('go-diagram/svg')
  const root = await load('go-diagram')
  assert.equal(root.createDiagram, svg.createDiagram)
  assert.equal(root.GridLayout, layouts.GridLayout)
  assert.equal(root.DiagramViewModel, core.DiagramViewModel)
  const model = core.createModel()
  model.applyLayout(new layouts.GridLayout())
  const d = svg.createDiagram({ data: model.data })
  d.destroy()
}
const globals = { structuredClone }
runInNewContext(await readFile('dist/go-diagram.umd.js', 'utf8'), globals)
assert.equal(typeof globals.GoDiagram.createDiagram, 'function')

const result = await build({
  entryPoints: ['src/core.ts'], platform: 'node', bundle: true,
  metafile: true, write: false
})
for (const path of Object.keys(result.metafile.inputs)) {
  assert.doesNotMatch(path, /^src\/(view|adapters)\//)
}
console.log('v1.9 exports, ESM, CommonJS, UMD and core dependency checks passed')
