import * as THREE from 'three'
import { LAYER_LABELS, type LayerId } from './ArchitectureFactory'

/**
 * 结构拆解不再是「8 个功能层朝四个方向炸开」，而是按真实营造单元
 * 自下而上纵向分层展开：同一楼层内的柱、枋、斗拱、檐椽、屋面成套移动，
 * 层与层之间归零堆叠、零交叠，配层序号与引导线。
 */

export interface ExplodeUnit {
  id: string
  label: string
  order: number
  group: THREE.Group
  layer: LayerId
  baseMinY: number
  baseMaxY: number
  offsetY: number
  /** 标签锚点：拆解 100% 时 = anchor + (0, offsetY, 0) */
  anchor: THREE.Vector3
  /** 引导线 X 位置 */
  railX: number
}

export interface ExplodePlan {
  units: ExplodeUnit[]
  totalHeight: number
  gap: number
  maxX: number
}

interface Item {
  obj: THREE.Object3D
  layer: LayerId
  box: THREE.Box3
}

const LAYER_ORDER: LayerId[] = ['platform', 'arch', 'column', 'beam', 'bracket', 'wall', 'roof', 'ornament']

/**
 * 归零堆叠顺序：不同原型承重逻辑不同，桥要先拱后桥面，殿堂先台基后柱网。
 * 同一 unit 内构件保持原始装配关系。
 */
const ORDER_BY_ARCHETYPE: Record<string, LayerId[]> = {
  stonebridge: ['arch', 'platform', 'column'],
  bridge: ['platform', 'arch', 'column', 'wall', 'beam', 'bracket', 'roof', 'ornament'],
  densePagoda: ['platform', 'wall', 'roof', 'ornament'],
  diaolou: ['platform', 'wall', 'column', 'beam', 'roof', 'ornament'],
  cliff: ['platform', 'beam', 'column', 'wall', 'roof', 'ornament'],
  siheyuan: ['platform', 'wall', 'column', 'beam', 'roof', 'ornament'],
}

const DEFAULT_ORDER: LayerId[] = ['platform', 'arch', 'column', 'wall', 'beam', 'bracket', 'roof', 'ornament']

/** 多层原型按楼层带切分：bounds 为每层起始海拔，屋面用檐口(minY)、柱用柱顶(maxY)判定 */
const TIERS: Record<string, { bounds: number[]; labels: string[] }> = {
  pagoda: {
    bounds: [2.4, 4.45, 6.5, 8.55],
    labels: ['一层 · 副阶柱网', '二层 · 平坐暗层', '三层 · 塔身', '四层 · 塔身', '五层 · 塔顶'],
  },
  circular: {
    bounds: [3.9, 5.9],
    labels: ['下檐 · 二十八柱', '中檐 · 十二柱', '上檐 · 四龙井柱'],
  },
  pavilion: {
    bounds: [4.3, 7.05],
    labels: ['一层 · 柱网层', '二层 · 平坐飞檐', '三层 · 顶阁'],
  },
  densePagoda: {
    bounds: [3.6, 6.5, 9.2],
    labels: ['一层 · 高塔身', '密檐 · 叠涩收分', '密檐 · 上部收分'],
  },
  diaolou: {
    bounds: [4.2, 8.0, 11.8],
    labels: ['楼身 · 下三层', '楼身 · 上两层', '顶阁 · 柱廊角堡'],
  },
  cornerTower: {
    bounds: [3.0],
    labels: ['下层 · 檐柱', '上层 · 十字脊顶'],
  },
  cliff: {
    bounds: [3.05, 5.55],
    labels: ['下层 · 栈道楼阁', '中层 · 崖壁楼阁', '上层 · 三教殿'],
  },
}

/** 构件归属修正：承托、瓦当随屋面走，马头墙压顶随墙体走 */
function effectiveLayer(item: Item): LayerId {
  const n = item.obj.name
  if (n === 'eave-support' || n === 'eave-tiles') return 'roof'
  if (n === 'matou-cap') return 'wall'
  return item.layer
}

function tierIndex(y: number, bounds: number[]): number {
  for (let i = bounds.length - 1; i >= 0; i--) {
    if (y >= bounds[i]) return i + 1
  }
  return 0
}

export function buildExplodePlan(
  root: THREE.Group,
  layers: Record<LayerId, THREE.Group>,
  archetype: string,
): ExplodePlan {
  root.updateMatrixWorld(true)
  const items: Item[] = []
  for (const id of LAYER_ORDER) {
    const layer = layers[id]
    for (const obj of [...layer.children]) {
      const box = new THREE.Box3().setFromObject(obj)
      if (!box.isEmpty()) items.push({ obj, layer: id, box })
    }
  }

  const buckets = new Map<string, { label: string; order: number; layer: LayerId; items: Item[] }>()
  const add = (key: string, label: string, order: number, layer: LayerId, item: Item) => {
    let b = buckets.get(key)
    if (!b) {
      b = { label, order, layer, items: [] }
      buckets.set(key, b)
    }
    b.items.push(item)
  }

  const tiers = TIERS[archetype]
  if (tiers) {
    // 多层建筑：台基独立，其余按楼层成套展开（屋面与檐椽、柱身与柱头永不分离）
    const colAnchors = items.filter(i =>
      i.layer === 'column' && i.obj instanceof THREE.Mesh &&
      (i.box.max.y - i.box.min.y) > 1.2,
    )
    for (const item of items) {
      if (item.layer === 'platform') {
        add('tier-platform', '台基 · 须弥座', 0, 'platform', item)
        continue
      }
      const el = effectiveLayer(item)
      // 柱身、柱础、柱头、斗拱按同一柱位锚点判定，避免同一根柱的构件被拆到不同楼层
      const cx = (item.box.min.x + item.box.max.x) / 2
      const cz = (item.box.min.z + item.box.max.z) / 2
      let judgeY = (item.box.min.y + item.box.max.y) / 2
      if (el === 'roof') judgeY = item.box.min.y
      else if (el === 'column' || el === 'bracket') {
        let best = Infinity
        let bx = 0, bz = 0
        for (const a of colAnchors) {
          const ax = (a.box.min.x + a.box.max.x) / 2
          const az = (a.box.min.z + a.box.max.z) / 2
          const d = Math.hypot(ax - cx, az - cz)
          if (d < best) { best = d; bx = ax; bz = az }
        }
        const anchor = colAnchors.find(a =>
          Math.abs((a.box.min.x + a.box.max.x) / 2 - bx) < 0.01 &&
          Math.abs((a.box.min.z + a.box.max.z) / 2 - bz) < 0.01)
        judgeY = best < 0.55 && anchor ? anchor.box.max.y : item.box.max.y
      }
      const idx = tierIndex(judgeY, tiers.bounds)
      const label = tiers.labels[Math.min(idx, tiers.labels.length - 1)] ?? `第 ${idx + 1} 层`
      add(`tier-${idx}`, `${label} · 柱枋斗拱屋面`, idx + 1, el, item)
    }
    // 塔刹 / 鎏金宝顶单独成一层，不混进顶层屋面
    for (const b of buckets.values()) {
      if (b.items.every(i => i.obj.name === 'finial' || i.obj.name === 'spire')) {
        b.label = archetype === 'pagoda' ? '塔刹 · 铁链宝顶' : '鎏金宝顶'
        b.order = 99
      }
    }
  } else {
    const order = ORDER_BY_ARCHETYPE[archetype] ?? DEFAULT_ORDER
    const labels: Record<LayerId, string> = {
      platform: '台基 · 石作',
      arch: '拱券 · 砌石',
      column: '柱网 · 立柱',
      beam: '梁架 · 额枋',
      bracket: '斗拱 · 铺作',
      wall: '墙体 · 围护',
      roof: '屋面 · 檐椽瓦垄',
      ornament: '脊饰 · 鸱吻瓦当',
    }
    if (archetype === 'stonebridge') {
      labels.arch = '主拱 · 楔形拱石'
      labels.platform = '桥面 · 石铺装'
      labels.column = '望柱 · 透雕栏板'
    }
    if (archetype === 'bridge') {
      labels.platform = '石墩 · 分水尖'
      labels.arch = '桥面 · 廊道'
      labels.column = '廊柱 · 亭柱'
    }
    if (archetype === 'fortress') {
      labels.wall = '宫墙 · 白宫红宫'
      labels.roof = '金顶 · 平顶金瓦'
      labels.ornament = '女儿墙 · 窗楣'
    }
    if (archetype === 'tulou') {
      labels.wall = '夯土外墙 · 小窗'
      labels.column = '环廊木柱'
      labels.beam = '楼层腰檐'
      labels.roof = '环形坡屋面'
    }
    if (archetype === 'densePagoda') {
      labels.platform = '塔基 · 须弥座'
      labels.wall = '塔身 · 十二边形收分'
      labels.roof = '密檐 · 叠涩挑出'
      labels.ornament = '塔刹 · 相轮宝珠'
    }
    if (archetype === 'diaolou') {
      labels.platform = '台基 · 混凝土'
      labels.wall = '楼身 · 厚墙铁窗'
      labels.column = '顶廊柱式'
      labels.roof = '西式穹顶'
      labels.ornament = '宝顶 · 角堡'
    }
    if (archetype === 'cliff') {
      labels.platform = '崖壁 · 岩体'
      labels.beam = '插崖横梁'
      labels.column = '栈道立柱'
      labels.wall = '殿身槅扇'
      labels.roof = '各层殿顶'
    }
    if (archetype === 'siheyuan') {
      labels.wall = '堡墙 · 门楼'
      labels.column = '院落柱廊'
      labels.beam = '额枋 · 甬道'
      labels.roof = '单坡屋顶 · 四水归堂'
    }
    order.forEach((id, idx) => {
      for (const item of items) {
        if (effectiveLayer(item) === id) add(id, labels[id] ?? LAYER_LABELS[id], idx, id, item)
      }
    })
  }

  // 重组到 root 下的独立单元
  const units: ExplodeUnit[] = []
  for (const [key, b] of buckets) {
    if (!b.items.length) continue
    const group = new THREE.Group()
    group.name = `unit-${key}`
    for (const item of b.items) group.add(item.obj)
    root.add(group)
    const box = new THREE.Box3()
    b.items.forEach(i => box.union(i.box))
    units.push({
      id: key,
      label: b.label,
      order: b.order,
      group,
      layer: b.layer,
      baseMinY: box.min.y,
      baseMaxY: box.max.y,
      offsetY: 0,
      anchor: new THREE.Vector3(box.max.x + 0.75, (box.min.y + box.max.y) / 2, box.max.z * 0.12),
      railX: box.max.x + 0.35,
    })
  }
  units.sort((a, b) => a.order - b.order || a.baseMinY - b.baseMinY)

  // 归零纵向堆叠：每层底面落在上一层顶面 + gap
  const rawH = Math.max(...units.map(u => u.baseMaxY)) - Math.min(...units.map(u => u.baseMinY))
  const gap = THREE.MathUtils.clamp(rawH * 0.055, 0.32, 0.62)
  let cursor = 0
  units.forEach(u => {
    u.offsetY = cursor - u.baseMinY
    cursor += (u.baseMaxY - u.baseMinY) + gap
  })
  let maxX = 0
  units.forEach(u => { maxX = Math.max(maxX, u.railX) })

  return { units, totalHeight: cursor, gap, maxX }
}

/** 热点坐标 -> 所属拆解单元偏移（按层 + 高度就近匹配） */
export function unitOffsetFor(plan: ExplodePlan, point: [number, number, number], layer?: LayerId): number {
  if (!plan.units.length) return 0
  const candidates = plan.units.filter(u => !layer || u.layer === layer)
  const pool = candidates.length ? candidates : plan.units
  let best = pool[0]
  let bestDist = Infinity
  for (const u of pool) {
    const mid = (u.baseMinY + u.baseMaxY) / 2
    const d = Math.abs(point[1] - mid)
    if (d < bestDist) { bestDist = d; best = u }
  }
  return best.offsetY
}
