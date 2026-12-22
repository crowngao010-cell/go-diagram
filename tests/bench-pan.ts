import { createDiagram } from '../src'
import { installDOM, eq } from './harness'

installDOM({ incremental: true })
const graph = createDiagram({
  container: '#diagram',
  data: {
    nodes: Array.from({ length: 10000 }, (_, i) => ({
      id: String(i), x: i % 100 * 200, y: Math.floor(i / 100) * 100
    })),
    links: []
  }
})
const times: number[] = []
for (let i = 0; i < 110; i++) {
  const start = performance.now()
  graph.setView({ offset: { x: -i * 64, y: -i * 32 } })
  if (i >= 10) times.push(performance.now() - start)
}
eq(graph.renderStats.totalNodes, 10000)
eq(graph.renderStats.drawnNodes, 96)
eq(graph.renderStats.indexed, true)
eq(graph.renderStats.sceneReused, true)
times.sort((a, b) => a - b)
console.log({ p50: times[49], p95: times[94], drawn: graph.renderStats.drawnNodes })
graph.destroy()