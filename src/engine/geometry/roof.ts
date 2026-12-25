import * as THREE from 'three'

export type RoofType = 'hip' | 'gableHip' | 'gable' | 'pyramidal' | 'conical' | 'barrel' | 'helmet'

export interface RoofOptions {
  type: RoofType
  width: number
  depth: number
  eaveY: number
  ridgeY: number
  /** 举折强度 0~1，越大屋面越凹 */
  curve?: number
  /** 檐角起翘高度 */
  upturn?: number
  /** 正脊长度占面阔比例 */
  ridgeRatio?: number
  segments?: number
}

interface Pt { x: number; z: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** 生成单个坡面：内边 -> 外边，带举折凹曲线与檐角起翘 */
function buildSlope(
  ia: Pt, ib: Pt, oa: Pt, ob: Pt,
  yInner: number, yOuter: number,
  curve: number, upturn: number,
  segU: number, segV: number,
  uRepeat: number,
): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const exp = 1 - curve * 0.5

  for (let j = 0; j <= segV; j++) {
    const v = j / segV
    for (let i = 0; i <= segU; i++) {
      const u = i / segU
      const x = lerp(lerp(ia.x, ib.x, u), lerp(oa.x, ob.x, u), v)
      const z = lerp(lerp(ia.z, ib.z, u), lerp(oa.z, ob.z, u), v)
      const corner = Math.pow(Math.abs(u - 0.5) * 2, 3)
      const y = lerp(yInner, yOuter, Math.pow(v, exp))
        + upturn * Math.pow(v, 4) * (0.22 + 0.78 * corner)
      pos.push(x, y, z)
      uv.push(u * uRepeat, v * 1.6)
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * (segU + 1) + i
      const b = a + segU + 1
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 环形攒尖坡面（圆形 / 多边形亭阁） */
function buildRadialSlope(
  radius: number, yOuter: number, yTop: number,
  sides: number, curve: number, upturn: number, segR: number,
): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const segA = sides > 0 ? sides : 64
  const exp = 1.15 + curve * 0.35

  for (let j = 0; j <= segR; j++) {
    const v = j / segR           // 0 = 檐口, 1 = 顶尖
    const t = 1 - v
    const r = radius * t
    for (let i = 0; i <= segA; i++) {
      const a = (i / segA) * Math.PI * 2
      const ripple = sides > 0 ? 1 + upturn * 0.02 * Math.cos(a * sides) : 1
      const y = lerp(yOuter, yTop, Math.pow(v, exp))
        + (v === 0 ? upturn * 0.3 : 0)
      pos.push(Math.cos(a) * r * ripple, y, Math.sin(a) * r * ripple)
      uv.push(i / segA * 8, v * 1.5)
    }
  }
  for (let j = 0; j < segR; j++) {
    for (let i = 0; i < segA; i++) {
      const a = j * (segA + 1) + i
      const b = a + segA + 1
      idx.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 卷棚顶：无正脊的弧形屋面 */
function buildBarrel(o: RoofOptions): THREE.BufferGeometry {
  const { width, depth, eaveY, ridgeY } = o
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const segA = 24, segX = 12
  const h = ridgeY - eaveY
  const R = (depth / 2) * (depth / 2) / (2 * h) + h / 2
  const centerY = ridgeY - R
  for (let i = 0; i <= segX; i++) {
    const u = i / segX
    const x = lerp(-width / 2, width / 2, u)
    for (let j = 0; j <= segA; j++) {
      const a = lerp(-Math.PI / 2 + 0.08, Math.PI / 2 - 0.08, j / segA)
      const y = centerY + Math.cos(a) * R
      const z = Math.sin(a) * (depth / 2)
      pos.push(x, y, z)
      uv.push(u * 5, j / segA * 1.5)
    }
  }
  for (let i = 0; i < segX; i++) {
    for (let j = 0; j < segA; j++) {
      const a = i * (segA + 1) + j
      const b = a + segA + 1
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export interface RoofResult {
  shell: THREE.BufferGeometry
  gables: THREE.BufferGeometry[]
}

/** 生成整座屋顶的几何体 */
export function buildRoofGeometry(o: RoofOptions): RoofResult {
  const curve = o.curve ?? 0.55
  const upturn = o.upturn ?? 0.28
  const seg = o.segments ?? 14
  const gables: THREE.BufferGeometry[] = []

  if (o.type === 'conical' || o.type === 'pyramidal') {
    const radius = o.type === 'conical' ? o.width / 2 : Math.max(o.width, o.depth) / 2
    const sides = o.type === 'pyramidal' ? 8 : 0
    return {
      shell: buildRadialSlope(radius, o.eaveY, o.ridgeY, sides, curve, upturn, seg),
      gables: [],
    }
  }

  if (o.type === 'barrel') return { shell: buildBarrel(o), gables: [] }

  // 盔顶：四坡向中心收束后反翘外翻，脊线交汇成盔状曲面（岳阳楼）
  if (o.type === 'helmet') {
    const w = o.width / 2, d = o.depth / 2
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    const seg = 20, segR = 12
    const cx = 0, cz = 0
    // 盔体：从檐口矩形向宝顶收缩，中途反凹再外翻
    const profile = (t: number) => {
      // t: 0=檐口 1=顶；先急收后缓收，尾端上翘
      const shrink = Math.pow(1 - t, 1.35)
      const y = o.eaveY + (o.ridgeY - o.eaveY) * Math.pow(t, 1.6)
        + (t > 0.82 ? (t - 0.82) * 1.8 * (o.ridgeY - o.eaveY) * 0.35 : 0)
      return { shrink, y }
    }
    for (let j = 0; j <= segR; j++) {
      const v = j / segR
      const { shrink, y } = profile(v)
      const corner = Math.pow(Math.abs(Math.cos(v * Math.PI * 0.5)), 0.55)
      const rw = w * shrink * (0.55 + 0.45 * Math.pow(v, 1.1))
      const rd = d * shrink * (0.55 + 0.45 * Math.pow(v, 1.1))
      // 四角反翘
      const flare = o.upturn ? o.upturn * 1.35 * Math.pow(Math.max(0, 1 - v * 2.2), 2) : 0
      for (let i = 0; i <= seg; i++) {
        const u = i / seg
        // 周长参数化矩形
        const px = Math.cos(u * Math.PI * 2)
        const pz = Math.sin(u * Math.PI * 2)
        const rx = cx + px * rw * (1 + flare * 0.25 * Math.abs(Math.sign(px)))
        const rz = cz + pz * rd * (1 + flare * 0.25 * Math.abs(Math.sign(pz)))
        pos.push(rx, y + flare * 0.4, rz)
        uv.push(u * 6, v * 1.5)
      }
    }
    for (let j = 0; j < segR; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return { shell: g, gables: [] }
  }

  const w = o.width / 2, d = o.depth / 2
  const ratio = o.ridgeRatio ?? (o.type === 'hip' ? 0.42 : 0.56)
  const rh = w * ratio
  const yI = o.ridgeY, yO = o.eaveY

  if (o.type === 'gable') {
    // 悬山 / 硬山：前后两坡
    const front = buildSlope({ x: -w, z: 0 }, { x: w, z: 0 }, { x: -w, z: d }, { x: w, z: d }, yI, yO, curve, upturn, seg, seg, 6)
    const back = buildSlope({ x: w, z: 0 }, { x: -w, z: 0 }, { x: w, z: -d }, { x: -w, z: -d }, yI, yO, curve, upturn, seg, seg, 6)
    return { shell: mergeSimple([front, back]), gables: [] }
  }

  // 庑殿 / 歇山：四坡
  const front = buildSlope({ x: -rh, z: 0 }, { x: rh, z: 0 }, { x: -w, z: d }, { x: w, z: d }, yI, yO, curve, upturn, seg, seg, 6)
  const back = buildSlope({ x: rh, z: 0 }, { x: -rh, z: 0 }, { x: w, z: -d }, { x: -w, z: -d }, yI, yO, curve, upturn, seg, seg, 6)
  const left = buildSlope({ x: -rh, z: 0 }, { x: -rh, z: 0 }, { x: -w, z: -d }, { x: -w, z: d }, yI, yO, curve, upturn, 2, seg, 4)
  const right = buildSlope({ x: rh, z: 0 }, { x: rh, z: 0 }, { x: w, z: d }, { x: w, z: -d }, yI, yO, curve, upturn, 2, seg, 4)

  if (o.type === 'gableHip') {
    // 歇山：左右坡只保留上半，下半以山花墙封护
    const upperL = clipSlopeV(left, 0.56, 2, seg)
    const upperR = clipSlopeV(right, 0.56, 2, seg)
    const midY = lerp(yI, yO, Math.pow(0.56, 1 - curve * 0.5))
    for (const sx of [-1, 1]) {
      const x = sx * (w - (w - rh) * 0.56)
      const zOut = d * 0.78
      const pts = [
        x, midY, -zOut,
        x, yO, -d,
        x, yO, d,
        x, midY, zOut,
      ]
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 1, 1], 2))
      g.setIndex([0, 1, 2, 0, 2, 3])
      g.computeVertexNormals()
      gables.push(g)
    }
    return { shell: mergeSimple([front, back, upperL, upperR]), gables }
  }

  return { shell: mergeSimple([front, back, left, right]), gables }
}

/** 截取坡面 v 方向的前一段（用于歇山上半坡） */
function clipSlopeV(g: THREE.BufferGeometry, maxV: number, segU: number, segV: number): THREE.BufferGeometry {
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const row = segU + 1
  const rows = segV + 1
  const keepRows = Math.max(2, Math.round(rows * maxV))
  const outPos: number[] = []
  const outUv: number[] = []
  const outIdx: number[] = []
  for (let j = 0; j < keepRows; j++) {
    for (let i = 0; i < row; i++) {
      const k = j * row + i
      outPos.push(pos.getX(k), pos.getY(k), pos.getZ(k))
      outUv.push(uv.getX(k), uv.getY(k))
    }
  }
  for (let j = 0; j < keepRows - 1; j++) {
    for (let i = 0; i < row - 1; i++) {
      const a = j * row + i, b = a + row
      outIdx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2))
  out.setIndex(outIdx)
  out.computeVertexNormals()
  return out
}

/** 轻量几何合并：仅合并 position/uv/index，不依赖 addons */
function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  let offset = 0
  for (const g of geos) {
    const p = g.getAttribute('position') as THREE.BufferAttribute
    const u = g.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      uv.push(u.getX(i), u.getY(i))
    }
    const ind = g.getIndex()
    if (ind) for (let i = 0; i < ind.count; i++) idx.push(ind.getX(i) + offset)
    else for (let i = 0; i < p.count; i++) idx.push(i + offset)
    offset += p.count
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  out.setIndex(idx)
  out.computeVertexNormals()
  return out
}
