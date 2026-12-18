/** 图标来源分类：内置自绘 / Iconify（icones.js.org）/ iconfont / 自定义扩展。 */
export type IconSource = 'builtin' | 'iconify' | 'iconfont' | 'custom'

/**
 * 一个矢量图标。内置图标用 `paths`（SVG <path> 的 d 集合），viewBox 默认 0 0 24 24。
 * 第三方图标可以使用下面任一种形态，按 body > symbol > char > paths 的优先级渲染：
 * - `body`：Iconify / 任意第三方 SVG 片段（可含 path、rect、g 等任意元素）
 * - `symbol`：iconfont symbol 方式，通过 `<use href="#id">` 引用外部 symbol 定义
 * - `char` + `fontFamily`：iconfont font-class / Unicode 字体图标
 */
export type IconDef = {
  name: string
  label?: string
  paths: string[]
  /** 是否填充（默认描边风格，仅作用于 paths 形态） */
  filled?: boolean
  viewBox?: string
  /** 第三方 SVG 原始片段，元素自带 fill="currentColor" 会被替换为节点图标颜色 */
  body?: string
  /** iconfont symbol 引用 id（不带 #），viewBox 通常为 0 0 1024 1024 */
  symbol?: string
  /** 字体图标字符（如 '\ue600'） */
  char?: string
  /** 字体图标字体族，默认 iconfont */
  fontFamily?: string
  /** 第三方图片图标 URL（png / svg 文件），按 viewBox 尺寸铺满 */
  url?: string
  /** 来源分类，仅用于统计与展示 */
  source?: IconSource
  /** 来源提供方名称（iconSources 注册表中的名字） */
  provider?: string
  /** 该图标所属图标库的浏览/挑选地址 */
  homepage?: string
}

export type IconOptions = Partial<IconDef> & {
  name: string
  /** paths 可省略：第三方图标使用 body / symbol / char 形态 */
  paths?: string[]
}
