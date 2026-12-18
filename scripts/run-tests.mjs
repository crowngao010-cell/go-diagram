import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const entry = process.argv[2] ?? 'tests/run.ts'
const out = entry.includes('bench') ? 'tests/.out/bench.mjs' : 'tests/.out/run.mjs'
mkdirSync('tests/.out', { recursive: true })
await build({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  outfile: out,
  logLevel: 'warning'
})
const result = spawnSync(process.execPath, [out], { stdio: 'inherit' })
process.exit(result.status ?? 1)
