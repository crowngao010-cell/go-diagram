import { textWidth } from './geometry'
import { TextWrapMode } from '../theme/types'

/** 按可用宽度把文本拆成多行；按字符贪心，中文与英文都适用。 */
export function wrapText(text: string, fontSize: number, available: number, maxLines = 3): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of [...text]) {
    if (char === '\n') { lines.push(current); current = ''; continue }
    const candidate = current + char
    if (current && textWidth(candidate, fontSize) > available) {
      lines.push(current)
      current = char
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = ellipsize(kept[maxLines - 1] + lines.slice(maxLines - 1).join(''), fontSize, available)
  return kept
}

/** 截断为可容纳的前缀 + 省略号。 */
export function ellipsize(text: string, fontSize: number, available: number): string {
  if (textWidth(text, fontSize) <= available) return text
  const chars = [...text]
  let out = ''
  for (const char of chars) {
    if (textWidth(out + char + '…', fontSize) > available) break
    out += char
  }
  return out + '…'
}

export function resolveWrapMode(nodeWrap: TextWrapMode | undefined, themeWrap: TextWrapMode): TextWrapMode {
  return nodeWrap ?? themeWrap
}
