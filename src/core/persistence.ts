import type { DiagramData, GroupData, LinkData, NodeData, Point } from '../model/types'
import type { LayoutOptions } from '../layout/Layout'
import { DiagramValidationError, type ValidationIssue, assertValidDiagram, assertValidSnapshot, migratePayload } from './schema'

export const SNAPSHOT_VERSION = 1
export const DEFAULT_STORAGE_KEY = 'go-diagram:snapshot'

export type ViewState = { scale: number; offset: Point; layout?: string }

/** 完整快照：数据 + 视图状态 + 元信息，保存 / 导出 / 远程加载共用。 */
export type DiagramSnapshot = {
  version: number
  savedAt: string
  name?: string
  view: ViewState
  data: DiagramData
}

/** 远程 JSON / 快照经归一化后的载荷。 */
export type DiagramPayload = {
  data: DiagramData
  view?: Partial<ViewState>
  layout?: string
  layoutOptions?: LayoutOptions
  meta?: Record<string, unknown>
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** 从任意对象里提取 { nodes, links, groups }，容忍 links/groups 缺省。 */
function toDiagramData(value: unknown): DiagramData | undefined {
  if (!isRecord(value) || !Array.isArray(value.nodes)) return undefined
  return {
    nodes: value.nodes as NodeData[],
    links: (Array.isArray(value.links) ? value.links : []) as LinkData[],
    ...(value.layers !== undefined ? { layers: value.layers as DiagramData['layers'] } : {}),
    ...(Array.isArray(value.groups) ? { groups: value.groups as GroupData[] } : {})
  }
}

function toView(value: unknown): Partial<ViewState> | undefined {
  if (!isRecord(value)) return undefined
  const view: Partial<ViewState> = {}
  if (typeof value.scale === 'number' && Number.isFinite(value.scale)) view.scale = value.scale
  const offset = value.offset
  if (isRecord(offset) && typeof offset.x === 'number' && typeof offset.y === 'number') {
    view.offset = { x: offset.x, y: offset.y }
  }
  if (typeof value.layout === 'string') view.layout = value.layout
  return Object.keys(view).length ? view : undefined
}

/**
 * 归一化远程 / 本地 JSON：
 * - 直接是 DiagramData（nodes/links）
 * - `{ diagram: {...} }` 或 `{ data: {...} }` 包裹
 * - DiagramSnapshot（version/savedAt/data/view）
 * 同时收集 layout、layoutOptions 与其余元信息。
 */
function inspectPayload(input: unknown) {
  if (!isRecord(input)) throw new Error('Invalid diagram payload: expected a JSON object')
  const data = toDiagramData(input) ?? toDiagramData(input.data) ?? toDiagramData(input.diagram)
  if (!data) throw new Error('Invalid diagram payload: missing nodes array')

  const raw = [input, input.data, input.diagram].find(value =>
    isRecord(value) && Array.isArray(value.nodes)) as Record<string, unknown>
  for (const path of ['links', 'groups', 'layers']) {
    if (raw[path] !== undefined && !Array.isArray(raw[path])) {
      throw new DiagramValidationError([{ path, code: 'ARRAY_REQUIRED', severity: 'error', message: '请提供数组' }])
    }
  }
  for (const key of ['nodes', 'links', 'groups', 'layers']) {
    const items = raw[key]
    if (!Array.isArray(items)) continue
    const index = items.findIndex(item => !isRecord(item))
    if (index >= 0) {
      throw new DiagramValidationError([{
        path: key + '[' + index + ']', code: 'INVALID_ITEM', severity: 'error', message: '请提供对象'
      }])
    }
  }
  const meta: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (!['nodes', 'links', 'groups', 'layers', 'data', 'diagram', 'view', 'layout', 'layoutOptions'].includes(key)) {
      meta[key] = value
    }
  }
  if (meta.schemaVersion === undefined && raw.schemaVersion !== undefined) {
    meta.schemaVersion = raw.schemaVersion
  }
  const payload: DiagramPayload = {
    data,
    view: toView(input.view),
    layout: typeof input.layout === 'string' ? input.layout : undefined,
    layoutOptions: isRecord(input.layoutOptions) ? input.layoutOptions as LayoutOptions : undefined,
    meta
  }
  // 统一入口：先做旧版本字段迁移，再校验；脏数据不会静默渲染出半个图
  const result = migratePayload(payload)
  assertValidDiagram(result.payload.data)
  return result
}

export function parseDiagramPayload(input: unknown): DiagramPayload {
  return inspectPayload(input).payload
}

export type MigrationIssue = ValidationIssue & { suggestion: string }

/** 预检不触发画布、历史和选区更新。 */
export function previewMigration(input: unknown) {
  try {
    const raw = typeof input === 'string' ? JSON.parse(input) : input
    const result = inspectPayload(structuredClone(raw))
    return { ok: true as const, ...result }
  } catch (error) {
    const issues: ValidationIssue[] = error instanceof DiagramValidationError ? error.issues : [{
      path: '$', severity: 'error', code: 'INVALID_INPUT',
      message: error instanceof Error ? error.message : String(error)
    }]
    return {
      ok: false as const,
      issues: issues.map((issue): MigrationIssue => ({
        ...issue,
        suggestion: issue.code === 'FUTURE_VERSION' ? '使用兼容此格式的新版库打开'
          : issue.path === '$' ? '检查 JSON 格式及 nodes 数组'
          : '检查 ' + issue.path + ' 的类型、取值和引用'
      }))
    }
  }
}

export function createSnapshot(data: DiagramData, view: ViewState, name?: string): DiagramSnapshot {
  return {
    version: SNAPSHOT_VERSION,
    savedAt: new Date().toISOString(),
    ...(name ? { name } : {}),
    view: structuredClone(view),
    data: structuredClone(data)
  }
}

/** 从 JSON 文本解析快照，非快照格式时按普通载荷处理。 */
export function parseSnapshot(text: string): DiagramPayload {
  const raw = JSON.parse(text)
  assertValidSnapshot(raw)
  return parseDiagramPayload(raw)
}
