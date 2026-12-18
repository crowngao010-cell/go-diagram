import { TextStyle } from '../model/types'

/** 将文字样式应用到 SVG 文本元素。 */
export function applyTextStyle(element: SVGTextElement, style: TextStyle | undefined, fallbackColor: string) {
  if (!style) return
  if (style.fontFamily) element.setAttribute('font-family', style.fontFamily)
  if (style.fontSize) element.setAttribute('font-size', String(style.fontSize))
  if (style.fontWeight) element.setAttribute('font-weight', String(style.fontWeight))
  if (style.fontStyle) element.setAttribute('font-style', style.fontStyle)
  if (style.letterSpacing) element.setAttribute('letter-spacing', String(style.letterSpacing))
  if (style.color) element.setAttribute('fill', style.color)
  else element.setAttribute('fill', fallbackColor)
  if (style.textAlign) element.setAttribute('text-anchor', style.textAlign)
}

/** 计算动画的负延迟，让 CSS 动画在每次 SVG 重绘后从相同相位继续。 */
export function animationDelay(defDuration: number, speed: number | undefined, epoch: number): string {
  const duration = speed && speed > 0 ? speed : defDuration
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  return `${-((((now - epoch) / 1000) % duration))}s`
}

/** 给元素挂上动画类，并设置相位延迟与可选的速度覆盖。 */
export function applyAnimation(
  element: Element,
  className: string,
  defDuration: number,
  speed: number | undefined,
  epoch: number
) {
  element.classList.add(className)
  const style = (element as SVGElement).style
  style.animationDelay = animationDelay(defDuration, speed, epoch)
  if (speed && speed > 0) style.animationDuration = `${speed}s`
}
