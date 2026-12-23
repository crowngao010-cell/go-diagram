import { createDiagram } from '../src'
import { installDOM, eq } from './harness'

installDOM({ incremental: true })
const nodes = Array.from({ length: 1000 }, (_, i) => ({
  id: String(i), x: i % 40 * 192, y: Math.floor(i / 40) * 100,
  width: 152, height: 60, data: { cpu: 0 }
}))
const links = Array.from({ length: 1500 }, (_, i) => ({
  id: 'link' + i, from: String(i % 1000), to: String((i + (i < 1000 ? 1 : 40)) % 1000)
}))
const graph = createDiagram({ container: '#diagram', data: { nodes, links } })
const commits: number[] = []
const renders: number[] = []
for (let round = 0; round < 110; round++) {
  const start = performance.now()
  graph.batch(() => {
    for (let i = 1; i <= 10; i++) {
      const cpu = (round * 7 + i * 13) % 100
      graph.updateNode(String(i), {
        data: { cpu }, fill: cpu > 80 ? '#b45309' : '#0f766e', text: String(cpu)
      })
    }
  }, { history: false })
  const committed = performance.now()
  graph.flush()
  const drawn = performance.now()
  for (let i = 1; i <= 10; i++) eq(graph.node(String(i)).data.cpu, (round * 7 + i * 13) % 100)
  if (round >= 10) {
    commits.push(committed - start)
    renders.push(drawn - committed)
  }
}
const p95 = (values: number[]) => values.sort((a, b) => a - b)[94]
console.log(JSON.stringify({ commit: p95(commits), render: p95(renders) }))
graph.destroy()
