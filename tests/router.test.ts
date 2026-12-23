import { suite, test, ok, eq, throws, installDOM, El } from './harness'
import {
  routers, routeToPath, routePointAt, offsetRoute, routeEndSegment,
  straightRouter, orthogonalRouter, bezierRouter, avoidRouter
} from '../src/route/Route'
import { renderLink } from '../src/view/linkRenderer'
import { lineStyles } from '../src/lineStyle/LineStyle'
import { themes } from '../src/theme/Theme'
import type { LinkData, NodeData, Point } from '../src/model/types'

const input = (obstacles: any[] = []) => ({
  from: { id: 'a', x: 0, y: 0, width: 100, height: 50 } as NodeData,
  to: { id: 'b', x: 400, y: 200, width: 100, height: 50 } as NodeData,
  fromCenter: { x: 50, y: 25 }, toCenter: { x: 450, y: 225 },
  start: { x: 100, y: 25 } as Point, end: { x: 400, y: 225 } as Point,
  obstacles
})

suite('连线路由几何', () => {
  test('5 种内置路由已注册', () => {
    for (const n of ['straight', 'orthogonal', 'bezier', 'avoid', 'smart']) ok(routers.has(n), n)
    eq(routers.default, 'straight')
  })
  test('straight 返回两点 line', () => {
    const r = straightRouter(input())
    eq(r.kind, 'line'); eq(r.points.length, 2)
  })
  test('orthogonal 生成 4 点折线且保持首尾', () => {
    const r = orthogonalRouter(input())
    eq(r.kind, 'polyline'); eq(r.points.length, 4)
    eq(r.points[0].x, 100); eq(r.points[3].x, 400)
    ok(routeToPath(r).startsWith('M') && routeToPath(r).includes('L'))
  })
  test('prefer=vh 改变折线方向', () => {
    const r = orthogonalRouter({ ...input(), options: { prefer: 'vh' } })
    eq(r.points[1].x, 100)
    ok(r.points[2].y === r.points[1].y)
  })
  test('bezier 生成 4 控制点与 C 指令', () => {
    const r = bezierRouter(input())
    eq(r.kind, 'cubic'); eq(r.points.length, 4)
    ok((r.d ?? '').includes(' C '))
    eq(routeToPath(r), r.d)
  })
  test('avoid 无障碍时退化为直线，有障碍时绕行', () => {
    eq(avoidRouter(input()).kind, 'line')
    const r = avoidRouter(input([{ x: 180, y: 60, width: 120, height: 80 }]))
    eq(r.kind, 'polyline')
    ok(r.points.length >= 4)
    ok(r.points.some(p => p.y < 60 || p.y > 140))
  })
  test('routePointAt 按比例取点', () => {
    const r = orthogonalRouter(input())
    const p0 = routePointAt(r, 0), p1 = routePointAt(r, 1), pm = routePointAt(r, 0.5)
    eq(p0.x, 100); eq(p1.x, 400)
    ok(pm.x > 100 && pm.x < 400)
  })
  test('offsetRoute 保持点数量与形状类型', () => {
    for (const r of [orthogonalRouter(input()), bezierRouter(input())]) {
      const shifted = offsetRoute(r, 4)
      eq(shifted.points.length, r.points.length)
      eq(shifted.kind, r.kind)
      ok(shifted.points.some((p, i) => p.x !== r.points[i].x || p.y !== r.points[i].y))
    }
  })
  test('routeEndSegment 方向正确', () => {
    const seg = routeEndSegment(bezierRouter(input()))
    eq(seg.end.x, 400); eq(seg.end.y, 225)
  })
  test('registerAs / resolve / setDefault', () => {
    routers.registerAs('t:route', straightRouter, { label: '测试路由' })
    ok(routers.has('t:route'))
    eq(routers.resolve('unknown').name, 'straight')
    routers.setDefault('t:route'); eq(routers.default, 't:route')
    routers.setDefault('straight')
    ok(routers.unregister('t:route'))
    throws(() => routers.setDefault('nope'), '可用路由')
  })
})

suite('线型 × 路由 渲染矩阵', () => {
  test('11 种线型 × 3 种路由：箭头唯一、标签避让、命中区存在', () => {
    const env = installDOM()
    themes.setActive('light')
    const styles = lineStyles.list().map(s => s.name)
    eq(styles.length, 11)
    let cases = 0
    for (const route of ['orthogonal', 'bezier', 'avoid']) {
      for (const lineType of styles) {
        const root = new El('g')
        const labels = new El('g')
        const link: LinkData = { id: `l-${route}-${lineType}`, from: 'a', to: 'b', arrow: 'end', lineType, route, label: '数据同步', animation: 'flow' }
        const obstacles = [
          { x: 0, y: 0, width: 100, height: 50 },
          { x: 400, y: 200, width: 100, height: 50 },
          { x: 230, y: 90, width: 60, height: 60 }
        ]
        const painter = renderLink(root as any, link, input().from, input().to,
          input().fromCenter, input().toCenter, 0, false, obstacles)
        const arrows = root.children.filter(e => e.attrs['marker-end'] || e.attrs['marker-start'])
        eq(arrows.length, 1, `${route}/${lineType} 箭头唯一`)
        ok(arrows[0].attrs.stroke === 'transparent', `${route}/${lineType} 箭头为独立承载线`)
        ok(root.children.some(e => e.attrs['data-link-id'] === link.id), `${route}/${lineType} 命中区`)
        ok(root.children.every(e => e.attrs.d !== 'undefined'), `${route}/${lineType} 无 undefined 路径`)
        ok(!!painter, `${route}/${lineType} 有标签绘制器`)
        painter!([], labels as any)
        const bg = labels.children.find(e => e.tag === 'rect')
        ok(!!bg, `${route}/${lineType} 标签背景`)
        if (bg) {
          const box = { x: Number(bg.attrs.x), y: Number(bg.attrs.y), width: Number(bg.attrs.width), height: Number(bg.attrs.height) }
          const hit = obstacles.some(o =>
            box.x < o.x + o.width && box.x + box.width > o.x && box.y < o.y + o.height && box.y + box.height > o.y)
          ok(!hit, `${route}/${lineType} 标签不压节点`)
        }
        cases++
      }
    }
    eq(cases, 33)
  })
  test('直线路由仍使用 <line> 保持旧行为', () => {
    installDOM()
    const root = new El('g')
    renderLink(root as any, { id: 'l', from: 'a', to: 'b', arrow: 'end', label: 'x', animation: 'dash' },
      input().from, input().to, input().fromCenter, input().toCenter, 0, false, [])
    ok(root.children.every(e => e.tag === 'line'))
    eq(root.children.filter(e => e.attrs['marker-end']).length, 1)
  })
  test('双向箭头只画一次承载线', () => {
    installDOM()
    const root = new El('g')
    renderLink(root as any, { id: 'l', from: 'a', to: 'b', arrow: 'both', route: 'bezier' },
      input().from, input().to, input().fromCenter, input().toCenter, 0, false, [])
    const hosts = root.children.filter(e => e.attrs['marker-end'] || e.attrs['marker-start'])
    eq(hosts.length, 1)
    ok(!!hosts[0].attrs['marker-start'] && !!hosts[0].attrs['marker-end'])
  })
})
