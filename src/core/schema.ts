import { validContainer } from '../model/container'
import type { DiagramData, GroupData, LinkData, NodeData } from '../model/types'
import { SNAPSHOT_VERSION, DiagramPayload, DiagramSnapshot } from './persistence'

/** 当前数据 schema 版本；migrate() 会把旧版本字段升级到该版本。 */
export const CURRENT_SCHEMA_VERSION = 2

export type ValidationIssue = {
  /** 可定位到字段的路径，如 nodes[2].x / links[0].to / groups[1].nodes[3] */
  path: string
  code: string
  message: string
  severity: 'error' | 'warning'
}

export class DiagramValidationError extends Error {
  readonly issues: ValidationIssue[]
  constructor(issues: ValidationIssue[]) {
    super(`Invalid diagram data:\n  ${issues.map(formatIssue).join('\n  ')}`)
    this.name = 'DiagramValidationError'
    this.issues = issues
  }
}

export function formatIssue(issue: ValidationIssue): string {
  return `[${issue.severity}] ${issue.path}: ${issue.message} (${issue.code})`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/**
 * 校验图数据，返回带字段路径的问题列表。
 * error 会阻止加载；warning 只提示（如未知线型、空组合、越界 opacity）。
 */
export function validateDiagram(data: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const add = (path: string, code: string, message: string, severity: 'error' | 'warning' = 'error') =>
    issues.push({ path, code, message, severity })

  if (!isRecord(data)) { add('$', 'NOT_OBJECT', '图数据必须是对象'); return issues }
  if (!Array.isArray(data.nodes)) add('nodes', 'NODES_NOT_ARRAY', 'nodes 必须是数组')
  if (data.links !== undefined && !Array.isArray(data.links)) add('links', 'LINKS_NOT_ARRAY', 'links 必须是数组')
  if (data.groups !== undefined && !Array.isArray(data.groups)) add('groups', 'GROUPS_NOT_ARRAY', 'groups 必须是数组')
  if (issues.length) return issues

  const nodes = data.nodes as unknown[]
  const links = (data.links ?? []) as unknown[]
  const groups = (data.groups ?? []) as unknown[]
  const ports = new Map<string, Set<string>>()
  if (data.layers !== undefined) {
    const ids = new Set<string>()
    if (!Array.isArray(data.layers)) add('layers', 'LAYERS', '图层必须是数组')
    else data.layers.forEach((layer, i) => {
      if (!isRecord(layer) || typeof layer.id !== 'string' || !layer.id || ids.has(layer.id) ||
          (layer.opacity !== undefined && (!finite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1)) ||
          (layer.zIndex !== undefined && !finite(layer.zIndex))) add('layers[' + i + ']', 'LAYER', '图层配置错误')
      else ids.add(layer.id)
    })
  }
  const nodeIds = new Set<string>()
  const linkIds = new Set<string>()
  const groupIds = new Set<string>()

  nodes.forEach((raw, index) => {
    const path = `nodes[${index}]`
    if (!isRecord(raw)) { add(path, 'NODE_NOT_OBJECT', '节点必须是对象'); return }
    const id = raw.id
    if (typeof id !== 'string' || !id) { add(`${path}.id`, 'NODE_ID', '节点 id 必须是非空字符串'); return }
    if (nodeIds.has(id)) add(`${path}.id`, 'DUPLICATE_NODE_ID', `节点 id 重复：${id}`)
    nodeIds.add(id)
    if (raw.angle !== undefined && !finite(raw.angle)) add(path, 'ANGLE', '旋转角必须是有限数字')
    if (raw.ports !== undefined) {
      const ids = new Set<string>()
      ports.set(id, ids)
      if (!Array.isArray(raw.ports)) add(path, 'PORTS', '端口必须是数组')
      else raw.ports.forEach((port, i) => {
        if (!isRecord(port) || typeof port.id !== 'string' || !port.id || ids.has(port.id) ||
          !['left','right','top','bottom'].includes(String(port.position)) ||
          (port.direction !== undefined && !['in','out','both'].includes(String(port.direction))) ||
          (port.offset !== undefined && (!finite(port.offset) || port.offset < 0 || port.offset > 1)) ||
          (port.maxConnections !== undefined && (!finite(port.maxConnections) || !Number.isInteger(port.maxConnections) || port.maxConnections < 0))) {
          add(path + '.ports[' + i + ']', 'PORT', '端口配置无效或 id 重复')
        } else ids.add(port.id)
      })
    }
    if (!finite(raw.x)) add(`${path}.x`, 'NODE_X', 'x 必须是有限数字')
    if (!finite(raw.y)) add(`${path}.y`, 'NODE_Y', 'y 必须是有限数字')
    for (const key of ['width', 'height']) {
      const value = raw[key]
      if (value !== undefined && (!finite(value) || value <= 0)) add(`${path}.${key}`, 'NODE_SIZE', `${key} 必须是正数`)
    }
    if (raw.opacity !== undefined && (!finite(raw.opacity) || raw.opacity < 0 || raw.opacity > 1)) {
      add(`${path}.opacity`, 'NODE_OPACITY', 'opacity 应在 0~1', 'warning')
    }
    if (raw.shape !== undefined && typeof raw.shape !== 'string') add(`${path}.shape`, 'NODE_SHAPE', 'shape 必须是字符串')
    if (raw.text !== undefined && typeof raw.text !== 'string') add(`${path}.text`, 'NODE_TEXT', 'text 必须是字符串')
    if (raw.contents !== undefined && !Array.isArray(raw.contents)) add(`${path}.contents`, 'NODE_CONTENTS', 'contents 必须是数组')
    if (raw.icon !== undefined && !isRecord(raw.icon)) add(`${path}.icon`, 'NODE_ICON', 'icon 必须是对象')
    if (raw.gradient !== undefined && (!Array.isArray(raw.gradient) || raw.gradient.length !== 2)) {
      add(`${path}.gradient`, 'NODE_GRADIENT', 'gradient 必须是 [起始色, 结束色]', 'warning')
    }
  })

  links.forEach((raw, index) => {
    const path = `links[${index}]`
    if (!isRecord(raw)) { add(path, 'LINK_NOT_OBJECT', '连线必须是对象'); return }
    const id = raw.id
    if (typeof id !== 'string' || !id) { add(`${path}.id`, 'LINK_ID', '连线 id 必须是非空字符串'); return }
    if (linkIds.has(id)) add(`${path}.id`, 'DUPLICATE_LINK_ID', `连线 id 重复：${id}`)
    linkIds.add(id)
    for (const side of ['from','to']) {
      const port = raw[side + 'Port']
      if (port !== undefined && !ports.get(String(raw[side]))?.has(String(port))) add(path, 'LINK_PORT', '端口不存在')
    }
    if (raw.points !== undefined && (!Array.isArray(raw.points) ||
      raw.points.some(p => !isRecord(p) || !finite(p.x) || !finite(p.y)))) add(path, 'POINTS', '拐点坐标无效')
    if (typeof raw.from !== 'string' || !nodeIds.has(raw.from)) add(`${path}.from`, 'LINK_FROM', `端点不存在：${String(raw.from)}`)
    if (typeof raw.to !== 'string' || !nodeIds.has(raw.to)) add(`${path}.to`, 'LINK_TO', `端点不存在：${String(raw.to)}`)
    if (raw.from === raw.to) add(`${path}.to`, 'LINK_SELF_LOOP', '不允许自环', 'warning')
    if (raw.strokeWidth !== undefined && (!finite(raw.strokeWidth) || raw.strokeWidth <= 0)) {
      add(`${path}.strokeWidth`, 'LINK_WIDTH', 'strokeWidth 必须是正数', 'warning')
    }
    if (raw.label !== undefined && typeof raw.label !== 'string' && !isRecord(raw.label)) {
      add(`${path}.label`, 'LINK_LABEL', 'label 必须是字符串或对象', 'warning')
    }
    const label = raw.label
    if (isRecord(label) && label.position !== undefined && (!finite(label.position) || label.position < 0 || label.position > 1)) {
      add(`${path}.label.position`, 'LABEL_POSITION', 'position 应在 0~1', 'warning')
    }
  })

  const owners = new Set<string>()
  groups.forEach((raw, index) => {
    const path = `groups[${index}]`
    if (!isRecord(raw)) { add(path, 'GROUP_NOT_OBJECT', '组合必须是对象'); return }
    const id = raw.id
    if (typeof id !== 'string' || !id) { add(`${path}.id`, 'GROUP_ID', '组合 id 必须是非空字符串'); return }
    if (groupIds.has(id)) add(`${path}.id`, 'DUPLICATE_GROUP_ID', `组合 id 重复：${id}`)
    groupIds.add(id)
    if (!Array.isArray(raw.nodes)) { add(`${path}.nodes`, 'GROUP_MEMBERS', 'nodes 必须是 id 数组'); return }
    ;(raw.nodes as unknown[]).forEach((member, i) => {
      if (typeof member !== 'string' || !nodeIds.has(member)) {
        add(`${path}.nodes[${i}]`, 'GROUP_MEMBER_MISSING', `成员节点不存在：${String(member)}`)
      }
    })
    if (raw.container !== undefined) {
      if (nodeIds.has(id) || linkIds.has(id)) add(path + '.id', 'CONTAINER_ID', '容器 ID 与节点或连线重复')
      if (raw.parent !== undefined && typeof raw.parent !== 'string') add(path + '.parent', 'CONTAINER_PARENT', '父容器 ID 必须是字符串')
      if (!validContainer(raw.container)) add(path + '.container', 'CONTAINER', '容器配置无效，换行需设置正数 extent')
      if (raw.padding !== undefined && (!finite(raw.padding) || raw.padding < 0)) {
        add(path + '.padding', 'CONTAINER_PADDING', '容器内边距必须非负')
      }
      for (const member of raw.nodes) {
        if (typeof member !== 'string') continue
        if (owners.has(member)) add(path + '.nodes', 'CONTAINER_OWNER', '成员重复归属：' + member)
        owners.add(member)
      }
    }
    if (raw.container === undefined && !raw.nodes.length) add(`${path}.nodes`, 'GROUP_EMPTY', '组合没有成员', 'warning')
    if (raw.padding !== undefined && (!finite(raw.padding) || raw.padding < 0)) {
      add(`${path}.padding`, 'GROUP_PADDING', 'padding 必须是非负数', 'warning')
    }
    if (raw.bounds !== undefined) {
      const bounds = raw.bounds
      if (!isRecord(bounds) || !['x', 'y', 'width', 'height'].every(key => finite(bounds[key]))) {
        add(`${path}.bounds`, 'GROUP_BOUNDS', 'bounds 必须含有限的 x/y/width/height')
      }
    }
  })

  // 组合父子关系：parent 必须存在且不能成环
  groups.forEach((raw, index) => {
    if (!isRecord(raw) || typeof raw.parent !== 'string') return
    const path = `groups[${index}].parent`
    const owner = groups.find(g => isRecord(g) && g.id === raw.parent)
    if (isRecord(owner) && (owner.container !== undefined) !== (raw.container !== undefined)) {
      add(path, 'CONTAINER_PARENT', '自动容器与普通组合不能混合嵌套')
    }
    if (!groupIds.has(raw.parent)) { add(path, 'GROUP_PARENT_MISSING', `父组合不存在：${raw.parent}`); return }
    const seen = new Set<string>([String(raw.id)])
    let parentName: string | undefined = raw.parent
    while (parentName) {
      if (seen.has(parentName)) { add(path, 'GROUP_PARENT_CYCLE', '组合 parent 形成环'); break }
      seen.add(parentName)
      const parentGroup = groups.find((g: unknown) => isRecord(g) && g.id === parentName)
      parentName = isRecord(parentGroup) && typeof parentGroup.parent === 'string' ? parentGroup.parent : undefined
    }
  })
  return issues
}

export function diagramErrors(data: unknown): ValidationIssue[] {
  return validateDiagram(data).filter(issue => issue.severity === 'error')
}

/** 校验失败时抛出带字段路径的错误，供统一加载入口使用。 */
export function assertValidDiagram(data: unknown): asserts data is DiagramData {
  const errors = diagramErrors(data)
  if (errors.length) throw new DiagramValidationError(errors)
}

/** 快照额外校验：version / savedAt / view 数值。 */
export function validateSnapshot(raw: unknown): ValidationIssue[] {
  const issues = validateDiagram(isRecord(raw) ? raw.data : undefined)
  if (!isRecord(raw)) return [{ path: '$', code: 'NOT_OBJECT', message: '快照必须是对象', severity: 'error' }]
  if (raw.version !== undefined && (!finite(raw.version) || raw.version > SNAPSHOT_VERSION)) {
    issues.push({ path: 'version', code: 'SNAPSHOT_VERSION', message: `不支持的快照版本（当前 ${SNAPSHOT_VERSION}）`, severity: 'error' })
  }
  if (raw.savedAt !== undefined && typeof raw.savedAt !== 'string') {
    issues.push({ path: 'savedAt', code: 'SNAPSHOT_TIME', message: 'savedAt 必须是 ISO 字符串', severity: 'error' })
  }
  if (raw.view !== undefined) {
    const view = raw.view
    if (!isRecord(view)) issues.push({ path: 'view', code: 'SNAPSHOT_VIEW', message: 'view 必须是对象', severity: 'error' })
    else {
      if (view.scale !== undefined && !finite(view.scale)) issues.push({ path: 'view.scale', code: 'VIEW_SCALE', message: 'scale 必须是有限数字', severity: 'error' })
      if (view.offset !== undefined && (!isRecord(view.offset) || !finite(view.offset.x) || !finite(view.offset.y))) {
        issues.push({ path: 'view.offset', code: 'VIEW_OFFSET', message: 'offset 必须是有限坐标', severity: 'error' })
      }
    }
  }
  return issues
}

export function assertValidSnapshot(raw: unknown): asserts raw is DiagramSnapshot {
  const errors = validateSnapshot(raw).filter(issue => issue.severity === 'error')
  if (errors.length) throw new DiagramValidationError(errors)
}

export type MigrationResult = {
  payload: DiagramPayload
  /** 从哪个版本升级而来 */
  fromVersion: number
  toVersion: number
  notes: string[]
}

/**
 * 把旧版本字段升级到当前 schema：
 * node.label→text、node.color→fill、node.nodeType→shape、
 * link.fromNode/toNode→from/to、link.dashed→lineType、group.title→label、group.nodeIds→nodes、
 * 顶层 version/schemaVersion 统一为 CURRENT_SCHEMA_VERSION，并保留业务 meta。
 */
export function migratePayload(payload: DiagramPayload): MigrationResult {
  const notes: string[] = []
  const meta = { ...(payload.meta ?? {}) }
  for (const path of ['schemaVersion', 'version']) {
    const version = meta[path]
    const max = path === 'version' && meta.savedAt !== undefined ? SNAPSHOT_VERSION : CURRENT_SCHEMA_VERSION
    if (path === 'schemaVersion' && version !== undefined &&
        (!finite(version) || !Number.isSafeInteger(version) || version < 0)) {
      throw new DiagramValidationError([{
        path, code: 'INVALID_VERSION', severity: 'error', message: '格式版本必须是非负整数'
      }])
    }
    if (finite(version) && version > max) {
      throw new DiagramValidationError([{
        path, code: 'FUTURE_VERSION', severity: 'error', message: '不支持的版本 ' + version
      }])
    }
  }
  const rawVersion = meta.schemaVersion ?? meta.version
  const fromVersion = finite(rawVersion) ? rawVersion : 0
  const data: DiagramData = {
    nodes: structuredClone(payload.data.nodes) as NodeData[],
    links: structuredClone(payload.data.links ?? []) as LinkData[],
    ...(payload.data.layers ? { layers: structuredClone(payload.data.layers) } : {}),
    ...(payload.data.groups ? { groups: structuredClone(payload.data.groups) as GroupData[] } : {})
  }

  if (fromVersion < CURRENT_SCHEMA_VERSION) {
    for (const node of data.nodes as Array<Record<string, unknown>>) {
      if (node.label !== undefined && node.text === undefined) { node.text = node.label; delete node.label; notes.push('node.label → text') }
      if (node.color !== undefined && node.fill === undefined) { node.fill = node.color; delete node.color; notes.push('node.color → fill') }
      if (node.nodeType !== undefined && node.shape === undefined) { node.shape = node.nodeType; delete node.nodeType; notes.push('node.nodeType → shape') }
    }
    for (const link of data.links as Array<Record<string, unknown>>) {
      if (link.fromNode !== undefined && link.from === undefined) { link.from = link.fromNode; delete link.fromNode; notes.push('link.fromNode → from') }
      if (link.toNode !== undefined && link.to === undefined) { link.to = link.toNode; delete link.toNode; notes.push('link.toNode → to') }
      if (link.dashed === true && link.lineType === undefined) { link.lineType = 'dashed'; notes.push('link.dashed → lineType') }
      delete link.dashed
    }
    for (const group of (data.groups ?? []) as Array<Record<string, unknown>>) {
      if (group.title !== undefined && group.label === undefined) { group.label = group.title; delete group.title; notes.push('group.title → label') }
      if (Array.isArray(group.nodeIds) && !Array.isArray(group.nodes)) { group.nodes = group.nodeIds; delete group.nodeIds; notes.push('group.nodeIds → nodes') }
    }
  }
  delete meta.version
  delete meta.schemaVersion
  meta.schemaVersion = CURRENT_SCHEMA_VERSION
  return {
    payload: {
      ...payload,
      data,
      meta,
      ...(payload.view ? { view: payload.view } : {})
    },
    fromVersion,
    toVersion: CURRENT_SCHEMA_VERSION,
    notes: [...new Set(notes)]
  }
}
