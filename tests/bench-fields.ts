import { installDOM, eq } from './harness'
import { createDiagram, defineNodeView } from '../src'

installDOM()
let reads = 0
const graph = createDiagram({
  container: '#diagram',
  views: [defineNodeView<{ count: number }>({
    name: 'count',
    text: item => { reads++; return String(item.count) }
  })],
  data: {
    nodes: Array.from({ length: 1000 }, (_, i) => ({
      id: String(i), view: 'count', x: i % 5 * 160, y: Math.floor(i / 5) * 70,
      data: { count: 0 }
    })),
    links: []
  }
})
const samples: number[] = []
let created = 0
reads = 0
for (let round = 1; round <= 100; round++) {
  const start = performance.now()
  graph.batch(() => {
    for (let i = 0; i < 10; i++) graph.updateFields('node', String(i), { count: round })
  }, { history: false })
  graph.flush()
  samples.push(performance.now() - start)
  created += graph.renderStats.createdNodes
}
eq(reads, 1000)
console.log('1000 nodes × 100 rounds, 10 writes per round', {
  reads, created, p95ms: samples.sort((a, b) => a - b)[94]
})
graph.destroy()