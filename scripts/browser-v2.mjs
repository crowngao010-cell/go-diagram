// 可选验收工具。通过 npm 安装 Playwright、Vue 3、React 18 和 react-dom 18 后运行。
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { createServer } from 'vite'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(process.env.DIAGRAM_TEST_ROOT ?? '.')
const require = createRequire(pathToFileURL(resolve(root, 'package.json')))
const { chromium, firefox, webkit } = require('playwright')
const frameworks = await build({
  stdin: {
    contents: `
      import * as Vue from 'vue'
      import * as React from 'react'
      import * as client from 'react-dom/client'
      window.frameworks = { Vue, React, client }
    `,
    resolveDir: root
  },
  write: false,
  bundle: true,
  define: { 'process.env.NODE_ENV': '"production"' }
})
const server = await createServer({
  server: { host: '127.0.0.1', port: 5240, open: false, watch: null, hmr: false }
})

async function exercise(page) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(12000)
  await page.goto(server.resolvedUrls.local[0] + 'pages/production.html')
  await page.waitForSelector('.service button')
  const click = id => page.locator('#' + id).click()
  const read = id => page.locator('#' + id).textContent()
  const timing = await page.evaluate(async () => {
    const samples = []
    const button = document.getElementById('run')
    button.click()
    let previous = performance.now()
    for (let i = 0; i < 110; i++) {
      await new Promise(resolve => requestAnimationFrame(resolve))
      const now = performance.now()
      if (i >= 10) samples.push(now - previous)
      previous = now
    }
    return samples.sort((a, b) => a - b)[94]
  })
  console.log('Frame interval p95 (ms)', timing)
  await page.waitForFunction(() => /推送 [1-9]/.test(document.querySelector('#metrics').textContent))
  if (process.argv.includes('--soak')) {
    for (let minute = 1; minute <= 30; minute++) {
      await page.waitForTimeout(60000)
      console.log(minute, await read('metrics'))
      assert.deepEqual(errors, [])
    }
  }
  await click('run')
  assert.match(await read('metrics'), /1000 节点.*1500 连线/)
  const node = page.locator('#stage [data-node-id="1"]').first()
  const box = await node.boundingBox()
  const startTransform = await node.getAttribute('transform')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await click('run')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 40, y + 28, { steps: 6 })
  await page.waitForTimeout(250)
  await page.mouse.move(x + 65, y + 40)
  await page.mouse.up()
  await click('run')
  const moved = await node.boundingBox()
  assert.ok(moved.x > box.x + 15)
  await click('undo')
  await page.waitForFunction(start => document.querySelector('#stage [data-node-id="1"]').getAttribute('transform') === start, startTransform)
  await node.dispatchEvent('wheel', { deltaY: -100, clientX: x, clientY: y })
  await page.waitForFunction(w => document.querySelector('#stage [data-node-id="1"]').getBoundingClientRect().width > w, box.width)
  await click('conflict')
  assert.match(await read('message'), /冲突字段 name/)
  await click('canvas')
  assert.ok(await page.locator('#snapshot').isVisible())
  await click('flow')
  await page.locator('.service button').click()
  const input = page.locator('.service input')
  await input.dispatchEvent('compositionstart')
  await input.fill('订单测试')
  await input.dispatchEvent('compositionend', { data: '订单测试' })
  await input.blur()
  await click('save')
  assert.equal(JSON.parse(await page.locator('#json').inputValue()).nodes[0].data.name, '订单测试')
  await click('flow')
  await page.locator('.service button').click()
  await page.waitForFunction(() => document.querySelector('#metrics').textContent.includes('重排 3'))
  await click('invalid')
  assert.match(await read('message'), /拒绝连接/)
  await click('bend')
  await click('collapse')
  await click('collapse')
  await click('preview')
  assert.match(await read('message'), /node.label/)
  await click('load')
  await click('save')
  assert.equal(JSON.parse(await page.locator('#json').inputValue()).groups.length, 3)
  await click('viewSource')
  await page.locator('.source-overlay').getByText('createModel', { exact: false }).first().waitFor()
  await page.addScriptTag({ content: frameworks.outputFiles[0].text })
  const results = await page.evaluate(async () => {
    const { createDiagram, createReactNode, createVueNode, defineNodeComponent } = await import('/src/index.ts')
    const { Vue, React, client } = window.frameworks
    const host = document.createElement('div')
    host.style.cssText = 'position:relative;width:600px;height:400px'
    document.body.append(host)
    const data = {
      nodes: [{ id: 'a', component: 'card', data: { count: 0 }, x: 20, y: 20 }],
      links: []
    }
    const components = [
      defineNodeComponent({
        name: 'card',
        mount(container, props) {
          const button = document.createElement('button')
          container.append(button)
          function update(p) {
            button.textContent = p.data.count
            button.onclick = () => p.update({ count: p.data.count + 1 })
          }
          update(props)
          return { update, destroy: () => button.remove() }
        }
      }),
      createVueNode('card', {
        props: ['data', 'update'],
        setup(p) {
          return () => Vue.h('button', { onClick: () => p.update({ count: p.data.count + 1 }) }, String(p.data.count))
        }
      }, Vue),
      createReactNode('card', p => React.createElement('button', {
        onClick: () => p.update({ count: p.data.count + 1 })
      }, p.data.count), React, client)
    ]
    const counts = []
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    for (const component of components) {
      const d = createDiagram({ container: host, data, components: [component] })
      await frame()
      host.querySelector('[data-component-layer] button').click()
      await frame()
      counts.push(d.node('a').data.count)
      d.undo()
      await frame()
      counts.push(d.node('a').data.count)
      d.destroy()
    }
    for (let i = 0; i < 100; i++) {
      const d = createDiagram({ container: host, data, components: [components[0]] })
      if (!i) {
        d.selectAll()
        host.querySelector('svg').dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Delete', isComposing: true, bubbles: true
        }))
        if (!d.toSVG().includes('data-node-id')) throw Error('SVG export or IME isolation failed')
      }
      d.removeNodeAnimated('a')
      d.destroy()
      if (host.children.length) throw Error('DOM leak')
    }
    host.remove()
    return counts
  })
  assert.deepEqual(results, [1, 0, 1, 0, 1, 0])
  assert.deepEqual(errors, [])
}

try {
  await server.listen()
  for (const engine of [chromium, firefox, webkit]) {
    const options = engine === chromium && process.env.CHROME_CHANNEL
      ? { channel: process.env.CHROME_CHANNEL } : {}
    const browser = await engine.launch(options)
    try {
      const page = await browser.newPage({ viewport: { width: 1350, height: 950 } })
      await exercise(page)
      console.log(engine.name(), browser.version(), 'PASS')
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
