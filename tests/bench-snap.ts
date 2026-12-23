import { createSnapSession } from '../src/editing/snap'
import { DEFAULT_ALIGNMENT } from '../src/core/alignment'
import { eq } from './harness'

const boxes = Array.from({ length: 10000 }, (_, i) => ({
  id: String(i), x: i % 100 * 200, y: Math.floor(i / 100) * 100, width: 140, height: 60
}))
const moving = [boxes.shift()!]
const expected: string[] = []
for (const indexed of [false, true]) {
  const start = performance.now()
  const snap = createSnapSession(moving, boxes, indexed)
  const setup = performance.now() - start
  const times: number[] = []
  let candidates = 0
  for (let i = 0; i < 110; i++) {
    const point = { x: i * 64, y: i * 32 }
    const t = performance.now()
    const result = snap(point, DEFAULT_ALIGNMENT, 1)
    const elapsed = performance.now() - t
    const actual = JSON.stringify([result.target, result.guides])
    if (!indexed) expected.push(actual)
    else eq(actual, expected[i])
    if (i >= 10) { times.push(elapsed); candidates += result.candidates }
  }
  console.log({ indexed, setup, candidates: candidates / times.length, p95: times.sort((a, b) => a - b)[94] })
}