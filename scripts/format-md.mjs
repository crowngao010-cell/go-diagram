#!/usr/bin/env node
/**
 * 项目 Markdown 排版规范化（零依赖）。
 *
 *   node scripts/format-md.mjs            格式化全部 *.md
 *   node scripts/format-md.mjs --check    仅检查，存在差异时退出码 1（供 CI 使用）
 *
 * 只调整源码排版，不改变 Markdown 语义与渲染结果：
 *   - 统一 LF、去行尾空白、折叠连续空行、文件末尾保留一个换行
 *   - 表格按显示宽度对齐列（中文按 2 列宽），保留 :--- / ---: 对齐标记与 \| 转义
 *   - 无语言标注的代码围栏补 `text`（目录树等纯文本块）
 * 代码块内部、GitHub Alerts、Mermaid、HTML 片段一律原样保留。
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const SKIP = new Set([
  '.git', '.workbuddy', 'node_modules', 'dist', 'dist-pages',
  'release', '.deploy-verify', 'tests'
])
const CHECK = process.argv.includes('--check')

function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue
    const path = join(dir, name)
    const stat = statSync(path)
    if (stat.isDirectory()) collect(path, out)
    else if (stat.isFile() && name.endsWith('.md')) out.push(path)
  }
  return out
}

/** 东亚全角字符按 2 列宽计算，其余按 1。 */
function displayWidth(text) {
  let width = 0
  for (const ch of text) {
    width += /[\u2E80-\u9FFF\uAC00-\uD7A3\uF900-\uFAFF\uFE10-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6\u{20000}-\u{30000}]/u.test(ch) ? 2 : 1
  }
  return width
}

const isTableRow = line => /^\s*\|.*\|\s*$/.test(line)

/** 按未转义的 `|` 切分单元格，保留 `\|` 字面量。 */
function splitRow(line) {
  let text = line.trim()
  if (text.startsWith('|')) text = text.slice(1)
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1)
  const cells = []
  let current = ''
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && text[i + 1] === '|') {
      current += '\\|'
      i++
    } else if (text[i] === '|') {
      cells.push(current.trim())
      current = ''
    } else {
      current += text[i]
    }
  }
  cells.push(current.trim())
  return cells
}

const isDelimiter = line => isTableRow(line) && splitRow(line).every(cell => /^:?-{3,}:?$/.test(cell))

/** 对齐一个完整的表格块（表头 + 分隔行 + 若干数据行）。 */
function alignTable(block) {
  const rows = block.map(splitRow)
  const columns = Math.max(...rows.map(row => row.length))
  const widths = Array(columns).fill(3)
  rows.forEach((row, r) => {
    if (r === 1) return
    for (let c = 0; c < columns; c++) {
      widths[c] = Math.max(widths[c], displayWidth(row[c] || ''))
    }
  })
  return rows.map((row, r) => {
    const cells = []
    for (let c = 0; c < columns; c++) {
      const raw = row[c] || ''
      if (r === 1) {
        const left = raw.startsWith(':')
        const right = raw.endsWith(':')
        const dashes = '-'.repeat(Math.max(3, widths[c] - (left ? 1 : 0) - (right ? 1 : 0)))
        cells.push((left ? ':' : '') + dashes + (right ? ':' : ''))
      } else {
        cells.push(raw + ' '.repeat(Math.max(0, widths[c] - displayWidth(raw))))
      }
    }
    return '| ' + cells.join(' | ') + ' |'
  })
}

function format(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const out = []
  let inFence = false
  let fenceChar = ''
  let fenceLength = 0
  let blanks = 0
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const fence = /^(\s{0,3})(`{3,}|~{3,})(.*)$/.exec(line)

    if (inFence) {
      if (fence && fence[2][0] === fenceChar && fence[2].length >= fenceLength && fence[3].trim() === '') {
        inFence = false
        out.push(line.trimEnd())
      } else {
        out.push(line)
      }
      blanks = 0
      i++
      continue
    }

    if (fence) {
      inFence = true
      fenceChar = fence[2][0]
      fenceLength = fence[2].length
      const language = fence[3].trim()
      out.push(language ? line.trimEnd() : `${fence[1]}${fence[2]}text`)
      blanks = 0
      i++
      continue
    }

    if (isTableRow(line) && isDelimiter(lines[i + 1] || '')) {
      const block = []
      while (i < lines.length && isTableRow(lines[i])) block.push(lines[i++])
      out.push(...alignTable(block))
      blanks = 0
      continue
    }

    const clean = line.replace(/[ \t]+$/, '')
    if (clean === '') {
      if (blanks++ === 0) out.push('')
    } else {
      blanks = 0
      out.push(clean)
    }
    i++
  }

  return out.join('\n').replace(/\n+$/, '') + '\n'
}

const files = collect(ROOT).sort()
let changed = 0
let tableRows = 0
for (const file of files) {
  const before = readFileSync(file, 'utf8')
  const after = format(before)
  if (before === after) continue
  changed++
  tableRows += after.split('\n').filter(isTableRow).length
  const name = relative(ROOT, file).replace(/\\/g, '/')
  console.log(`${CHECK ? '[需排版]' : '[已排版]'} ${name}`)
  if (!CHECK) writeFileSync(file, after, 'utf8')
}

console.log(`\n${CHECK ? '检查' : '格式化'} ${files.length} 个 Markdown 文件，${changed} 个${CHECK ? '需要排版' : '已更新'}，表格行 ${tableRows} 行`)
if (CHECK && changed) {
  console.log('运行 npm run format:md 统一排版')
  process.exitCode = 1
}
