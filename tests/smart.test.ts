import { createDiagram, simplifyPath, resolveConnection } from '../src'
import { suite, test, eq, ok, throws, installDOM } from './harness'

const data = () => ({
  nodes: [
    { id: 'a', x: 0, y: 100, width: 100, height: 60, ports: [
      { id: 'wrong', position: 'right', type: 'video' },
      { id: 'far', position: 'left', direction: 'out', type: 'data' },
      { id: 'near', position: 'right', direction: 'out', type: 'data', maxConnections: 1 }
    ] },
    { id: 'b', x: 640, y: 100, width: 100, height: 60, ports: [
      { id: 'input', position: 'left', direction: 'in', type: 'data' }
    ] },
    { id: 'c', x: 180, y: 0, width: 120, height: 180 },
    { id: 'd', x: 420, y: 80, width: 120, height: 180 }
  ],
  links: []
})
const link = { id: 'ab', from: 'a', to: 'b', route: 'smart' }

suite('智能路由', () => {
  test('最近兼容端口、固定端口和容量', () => {
    const d = createDiagram({ data: data() })
    eq(d.resolveLink(link)?.fromPort, 'near')
    eq(d.resolveLink({ ...link, fromPort: 'wrong' }), undefined)
    eq(d.connect(link).toPort, 'input')
    eq(d.resolveLink({ ...link, id: 'second' })?.fromPort, 'far')
    eq(d.resolveLink({ ...link, id: 'reverse', from: 'b', to: 'a' }), undefined)
    d.undo()
    eq(d.links.all().length, 0)
  })
  test('校验器和权限生效', () => {
    const d = createDiagram({ data: data() })
    d.setConnectionValidator(({ sourcePort }) => sourcePort?.id !== 'near')
    eq(d.resolveLink(link)?.fromPort, 'far')
    d.lockNode('b')
    throws(() => d.connect(link))
    eq(d.links.all().length, 0)
    eq(resolveConnection(data(), { ...link, to: 'missing' }), undefined)
  })
  test('自动选择显式启用，旧模式保留', () => {
    const legacy = createDiagram({ data: data() })
    throws(() => legacy.addLink(link))
    const d = createDiagram({ data: data(), autoPorts: true })
    d.addLink(link)
    eq(d.link('ab').fromPort, 'near')
  })
  test('多障碍避让、净距和正交性', () => {
    const d = createDiagram({ data: data() })
    d.connect(link)
    const route = d.getLinkRoute('ab')
    eq(route.fallback, undefined)
    const path = route.points
    eq(path[0].x, 100)
    ok(path.length > 3)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      ok(a.x === b.x || a.y === b.y)
      for (const n of data().nodes.slice(2)) {
        ok(Math.max(a.x, b.x) <= n.x - 12 || Math.min(a.x, b.x) >= n.x + n.width + 12 ||
          Math.max(a.y, b.y) <= n.y - 12 || Math.min(a.y, b.y) >= n.y + n.height + 12)
      }
    }
  })
  test('固定路径、恢复与撤销', () => {
    const d = createDiagram({ data: data() })
    d.connect(link)
    ok(d.editLinkPath('ab', 'freeze'))
    const before = JSON.stringify(d.getLinkRoute('ab').points)
    d.updateNode('c', { y: 400 })
    eq(JSON.stringify(d.getLinkRoute('ab').points), before)
    ok(d.editLinkPath('ab', 'reset'))
    d.undo()
    eq(JSON.stringify(d.getLinkRoute('ab').points), before)
    d.setReadOnly(true)
    ok(!d.editLinkPath('ab', 'reset'))
  })
  test('折点优化保留折返段', () => {
    const path = [0, 1, 1, 3, 2].map(x => ({ x, y: 5 }))
    eq(simplifyPath(path).map(p => p.x).join(), '0,3,2')
  })
  test('离屏端点之间的绕行段保留绘制', () => {
    installDOM()
    const d = createDiagram({ container: '#diagram', data: data(), viewport: { overscan: 0 } })
    d.connect(link)
    d.flush()
    d.setView({ offset: { x: 0, y: -180 } })
    eq(d.renderStats.drawnLinks, 1)
    d.destroy()
  })
  test('密集障碍超预算时受控回退', () => {
    const input = data()
    for (let i = 0; i < 100; i++) {
      input.nodes.push({ id: 'extra' + i, x: 300, y: i, width: 10, height: 10 })
    }
    const d = createDiagram({ data: input })
    d.connect(link)
    eq(d.getLinkRoute('ab').fallback, 'budget')
  })
  test('阻塞与非法参数显式回退', () => {
    const d = createDiagram({ data: data() })
    d.connect(link)
    d.updateNode('c', { x: 105 })
    eq(d.getLinkRoute('ab').fallback, 'blocked')
    ok(!d.editLinkPath('ab', 'freeze'))
    d.updateLink('ab', { routeOptions: { clearance: -1 } })
    eq(d.getLinkRoute('ab').fallback, 'options')
  })
})