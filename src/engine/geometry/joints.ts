import * as THREE from 'three'
import type { RoofOptions } from './roof'
import { createArchBracket } from './details'

/**
 * 连接节点构件库
 *
 * 传统木构的"惊艳"不在单体，而在节点：柱头怎么托住栌斗、斗拱怎么咬合、
 * 椽子怎么把屋面荷载传到檐檩、石栏板怎么卡进望柱。这里把每个交接处
 * 做成可复用的真实构造，而不是让两根方木在空间中相交。
 */

export interface JointPalette {
  wood: THREE.Material
  paint: THREE.Material
  gold: THREE.Material
  stone: THREE.Material
}

const M = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.Mesh => {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}
const BOX = (w: number, h: number, d: number, mat: THREE.Material) => M(new THREE.BoxGeometry(w, h, d), mat)
const CYL = (rt: number, rb: number, h: number, seg: number, mat: THREE.Material) =>
  M(new THREE.CylinderGeometry(rt, rb, h, seg), mat)

/** 方斗：斗底 → 斗腰 → 斗耳，顶面刻十字槽 */
function createDou(size: number, height: number, mat: THREE.Material, slot: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const base = BOX(size * 0.8, height * 0.26, size * 0.8, mat)
  base.position.y = height * 0.13
  const waist = BOX(size * 0.64, height * 0.32, size * 0.64, mat)
  waist.position.y = height * 0.44
  const top = BOX(size, height * 0.42, size, mat)
  top.position.y = height * 0.79
  g.add(base, waist, top)
  // 斗耳槽：两条深色细缝，暗示拱木嵌入方向
  const sx = BOX(size * 0.88, 0.008, size * 0.13, slot)
  sx.position.y = height * 1.001
  const sz = BOX(size * 0.13, 0.008, size * 0.88, slot)
  sz.position.y = height * 1.001
  g.add(sx, sz)
  return g
}

/** 雀替：柱与额枋夹角处的卷草托木 */
function createQueTi(len: number, h: number, mat: THREE.Material, side: number, axis: 'x' | 'z'): THREE.Group {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0, h)
  s.quadraticCurveTo(len * 0.42, h * 0.98, len * 0.92, h * 0.42)
  s.quadraticCurveTo(len * 0.72, h * 0.5, len * 0.46, h * 0.2)
  s.quadraticCurveTo(len * 0.24, h * 0.06, 0, 0)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.055, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 7,
  })
  const m = M(geo, mat)
  if (axis === 'x') {
    m.rotation.y = side > 0 ? 0 : Math.PI
    m.scale.x = side
  } else {
    m.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2
    m.scale.x = side
  }
  g.add(m)
  return g
}

// ---------------------------------------------------------------- 柱头节点
export interface ColumnHeadOptions {
  /** 柱顶标高 */
  y: number
  radius: number
  /** 哪些方向出额枋 */
  axis: 'x' | 'z' | 'both'
  /** 是否叠斗拱（殿堂为 true，园林/民居可为 false） */
  bracket?: boolean
  scale?: number
  /** 额枋高度，雀替据此定位 */
  beamH?: number
}

/**
 * 柱头节点：柱盘 → 栌斗 → 柱头枋 → 雀替 → 额枋出头。
 * 额枋在柱心穿过并两端出头，端头做卷杀斜面，柱角由雀替承托。
 */
export function createColumnHeadJoint(
  x: number, z: number, P: JointPalette, o: ColumnHeadOptions,
): THREE.Group {
  const g = new THREE.Group()
  g.position.set(x, o.y, z)
  const s = o.scale ?? 1
  const r = o.radius
  const bh = o.beamH ?? 0.26

  // 柱头盘：柱身与栌斗之间的过渡
  const cap = CYL(r * 1.16, r * 1.02, 0.075 * s, 12, P.wood)
  cap.position.y = 0.037 * s
  g.add(cap)

  // 栌斗（坐斗）
  const lu = createDou(0.46 * s, 0.26 * s, P.wood, P.paint)
  lu.position.y = 0.075 * s
  g.add(lu)

  // 柱头枋：十字交叉的两根短枋，压在栌斗上
  const fangY = 0.35 * s
  if (o.axis === 'x' || o.axis === 'both') {
    const fx = BOX(0.58 * s, 0.11 * s, 0.16 * s, P.paint)
    fx.position.y = fangY
    g.add(fx)
  }
  if (o.axis === 'z' || o.axis === 'both') {
    const fz = BOX(0.16 * s, 0.11 * s, 0.58 * s, P.paint)
    fz.position.y = fangY
    g.add(fz)
  }

  // 雀替：撑在额枋下方两端
  const qy = -bh * 0.95
  if (o.axis === 'x' || o.axis === 'both') {
    for (const sx of [-1, 1]) {
      const q = createQueTi(0.48 * s, bh * 0.92, P.paint, sx, 'x')
      q.position.set(0, qy, 0)
      g.add(q)
    }
  }
  if (o.axis === 'z' || o.axis === 'both') {
    for (const sz of [-1, 1]) {
      const q = createQueTi(0.44 * s, bh * 0.86, P.paint, sz, 'z')
      q.position.set(0, qy - 0.02, 0)
      g.add(q)
    }
  }

  // 额枋出头：柱心两侧各伸 0.2，端部斜切（用旋转的小方块暗示卷杀）
  if (o.axis === 'x' || o.axis === 'both') {
    for (const sx of [-1, 1]) {
      const head = BOX(0.2 * s, bh * 0.82, 0.2 * s, P.wood)
      head.position.set(sx * 0.34 * s, -bh * 0.46, 0)
      head.rotation.z = sx * 0.16
      g.add(head)
    }
  }
  if (o.axis === 'z' || o.axis === 'both') {
    for (const sz of [-1, 1]) {
      const head = BOX(0.2 * s, bh * 0.82, 0.2 * s, P.wood)
      head.position.set(0, -bh * 0.46, sz * 0.34 * s)
      head.rotation.x = -sz * 0.16
      g.add(head)
    }
  }

  return g
}

// ---------------------------------------------------------------- 斗拱
export interface DougongSetOptions {
  scale?: number
  layers?: number
  /** 出跳数量（唐构 2，清式 1） */
  arms?: number
}

/**
 * 一朵完整斗拱：栌斗 → 泥道拱 → 华拱 → 瓜子拱 → 令拱 → 耍头 → 替木。
 * 出挑方向为局部 +Z，由调用方旋转到对应檐面。
 */
export function createDougongSet(P: JointPalette, o: DougongSetOptions = {}): THREE.Group {
  const g = new THREE.Group()
  const s = o.scale ?? 1
  const layers = o.layers ?? 3
  const arms = o.arms ?? 1

  // 栌斗
  const lu = createDou(0.54 * s, 0.28 * s, P.wood, P.paint)
  g.add(lu)
  let y = 0.28 * s

  // 泥道拱（横）+ 两端散斗
  const mudao = createArchBracket(1.44 * s, 0.16 * s, 0.17 * s, P.paint)
  mudao.position.y = y
  g.add(mudao)
  for (const sx of [-1, 1]) {
    const d = createDou(0.24 * s, 0.15 * s, P.wood, P.paint)
    d.position.set(sx * 0.62 * s, y + 0.16 * s, 0)
    g.add(d)
  }

  for (let i = 0; i < layers; i++) {
    const k = 1 - i * 0.13
    const out = i * 0.19 * s
    const ly = y + 0.31 * s + i * 0.3 * s

    // 华拱：沿出挑方向前后成对，托住上层
    if (i < arms) {
      for (const dir of [-1, 1]) {
        const hua = createArchBracket(0.86 * s, 0.15 * s, 0.16 * s, P.wood)
        hua.rotation.y = Math.PI / 2
        hua.position.set(0, ly, out + dir * 0.22 * s)
        g.add(hua)
        const jiao = createDou(0.23 * s, 0.14 * s, P.wood, P.paint)
        jiao.position.set(0, ly + 0.15 * s, out + dir * 0.4 * s)
        g.add(jiao)
      }
    }

    // 横拱：瓜子拱 / 令拱，两端散斗
    const gong = createArchBracket(1.52 * k * s, 0.15 * s, 0.17 * s, i === layers - 1 ? P.paint : P.wood)
    gong.position.set(0, ly, out)
    g.add(gong)
    for (const sx of [-1, 1]) {
      const d = createDou(0.23 * s, 0.14 * s, P.wood, P.paint)
      d.position.set(sx * 0.65 * k * s, ly + 0.15 * s, out)
      g.add(d)
    }
  }

  // 耍头：最上层斜出的杠杆，端头卷杀
  const topY = y + 0.31 * s + layers * 0.3 * s
  const shua = BOX(0.15 * s, 0.13 * s, 0.82 * s, P.paint)
  shua.position.set(0, topY - 0.08 * s, (layers - 1) * 0.19 * s + 0.24 * s)
  shua.rotation.x = -0.22
  g.add(shua)

  // 替木：承檐檩的通长垫木
  const ti = BOX(1.78 * s, 0.1 * s, 0.24 * s, P.wood)
  ti.position.set(0, topY + 0.06 * s, (layers - 1) * 0.19 * s + 0.1 * s)
  g.add(ti)

  return g
}

/**
 * 沿给定柱位排布斗拱，确保每朵正对柱头。
 * points 为世界坐标 [x,z]；rotation 为檐面朝向（弧度）。
 */
export function createDougongRowAt(
  points: [number, number][], y: number, rotation: number, P: JointPalette, o: DougongSetOptions,
): THREE.Group {
  const g = new THREE.Group()
  const proto = createDougongSet(P, o)
  for (const [x, z] of points) {
    const d = proto.clone(true)
    d.position.set(x, y, z)
    d.rotation.y = rotation
    g.add(d)
  }
  return g
}

// ---------------------------------------------------------------- 檐下承托
/** 近檐处屋面坡度：由举折曲线在 v→1 处的导数求得，span 为该坡面的水平进深 */
function eaveSlope(o: RoofOptions, span: number, u = 0.5): number {
  const curve = o.curve ?? 0.55
  const upturn = o.upturn ?? 0.28
  const exp = 1 - curve * 0.5
  const corner = Math.pow(Math.abs(u - 0.5) * 2, 3)
  const dy = (o.eaveY - o.ridgeY) * exp + upturn * 4 * (0.22 + 0.78 * corner)
  return Math.max(0.05, Math.abs(dy)) / Math.max(0.1, span)
}

/**
 * 檐下承托体系：檐檩 → 檐椽 → 飞椽 → 连檐 → 望板。
 * 椽子直接贴在屋面下表面，把"薄片屋顶"变成有厚度的木构屋面。
 */
export function createEaveSupport(o: RoofOptions, P: JointPalette): THREE.Group {
  const g = new THREE.Group()
  g.name = 'eave-support'
  const w = o.width / 2, d = o.depth / 2
  const y = o.eaveY

  // 攒尖 / 盔顶 / pyramidal：放射椽 + 环檩，严格贴合举折曲面
  if (o.type === 'conical' || o.type === 'pyramidal' || o.type === 'helmet') {
    const n = o.type === 'conical' ? Math.max(36, Math.floor(w * 11)) : 8 * 5
    const curve = o.curve ?? 0.38
    const upturn = o.upturn ?? 0.16
    const exp = 1.15 + curve * 0.35
    // buildRadialSlope 的同一条曲面：v=0 檐口，v=1 顶尖
    const roofY = (r: number) => {
      const v = Math.max(0, 1 - r / w)
      return y + (o.ridgeY - y) * Math.pow(v, exp) + (v < 0.02 ? upturn * 0.3 : 0)
    }
    const segs = 3
    const rafter = new THREE.BoxGeometry(0.07, 0.085, 1)
    const inst = new THREE.InstancedMesh(rafter, P.wood, n * segs)
    const dummy = new THREE.Object3D()
    const zAxis = new THREE.Vector3(0, 0, 1)
    let k = 0
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const ca = Math.cos(a), sa = Math.sin(a)
      for (let s = 0; s < segs; s++) {
        const r0 = w * (0.62 + 0.38 * s / segs)
        const r1 = w * (0.62 + 0.38 * (s + 1) / segs)
        const y0 = roofY(r0) - 0.1
        const y1 = roofY(r1) - 0.1
        const mid = (r0 + r1) / 2
        const dir = new THREE.Vector3(ca * (r1 - r0), y1 - y0, sa * (r1 - r0))
        const len = dir.length()
        dummy.position.set(ca * mid, (y0 + y1) / 2, sa * mid)
        dummy.quaternion.setFromUnitVectors(zAxis, dir.normalize())
        dummy.scale.set(1, 1, len)
        dummy.updateMatrix()
        inst.setMatrixAt(k++, dummy.matrix)
      }
    }
    inst.instanceMatrix.needsUpdate = true
    inst.castShadow = true
    g.add(inst)
    for (const f of [0.55, 0.78, 0.96]) {
      const ring = M(new THREE.TorusGeometry(w * f, 0.075, 6, 64), P.wood)
      ring.rotation.x = Math.PI / 2
      ring.position.y = roofY(w * f) - 0.12
      g.add(ring)
    }
    return g
  }

  // 四坡 / 两坡：四面各一排檐椽
  // 平移在世界坐标中应用，左右坡必须把 out 放到 X 轴而非 Z 轴
  const dirs: { len: number; pos: [number, number, number]; rot: number; span: number }[] = [
    { len: w * 2, pos: [0, y, d], rot: 0, span: d },
    { len: w * 2, pos: [0, y, -d], rot: Math.PI, span: d },
    { len: d * 2, pos: [w, y, 0], rot: Math.PI / 2, span: w },
    { len: d * 2, pos: [-w, y, 0], rot: -Math.PI / 2, span: w },
  ]

  // 悬山/硬山/卷棚只有前后两坡，山墙侧不设檐椽
  const activeDirs = (o.type === 'gable' || o.type === 'barrel') ? dirs.slice(0, 2) : dirs
  for (const side of activeDirs) {
    const n = Math.max(4, Math.floor(side.len / 0.3))
    const sub = new THREE.Group()
    sub.rotation.y = side.rot
    sub.position.set(...side.pos)

    // 檐椽：沿局部 +Z 挑出，内端搭接在檐檩上
    const slope = eaveSlope(o, side.span)
    const rafterLen = 0.92
    const rafterGeo = new THREE.BoxGeometry(0.075, 0.09, rafterLen)
    const rafters = new THREE.InstancedMesh(rafterGeo, P.wood, n + 1)
    const dummy = new THREE.Object3D()
    for (let i = 0; i <= n; i++) {
      const x = -side.len / 2 + (i / n) * side.len
      dummy.position.set(x, -0.1 - slope * rafterLen / 2, -rafterLen / 2)
      dummy.rotation.set(Math.atan(slope), 0, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      rafters.setMatrixAt(i, dummy.matrix)
    }
    rafters.instanceMatrix.needsUpdate = true
    rafters.castShadow = true
    sub.add(rafters)

    // 飞椽：檐口外挑，略上翘，方椽头
    const flyGeo = new THREE.BoxGeometry(0.072, 0.075, 0.34)
    const fly = new THREE.InstancedMesh(flyGeo, P.wood, n + 1)
    for (let i = 0; i <= n; i++) {
      const x = -side.len / 2 + (i / n) * side.len
      dummy.position.set(x, -0.06, 0.17)
      dummy.rotation.set(-0.12, 0, 0)
      dummy.updateMatrix()
      fly.setMatrixAt(i, dummy.matrix)
    }
    fly.instanceMatrix.needsUpdate = true
    fly.castShadow = true
    sub.add(fly)

    // 檐檩：圆木，承椽尾
    const purlin = CYL(0.095, 0.095, side.len + 0.24, 10, P.wood)
    purlin.rotation.z = Math.PI / 2
    purlin.position.set(0, -0.1 - slope * rafterLen, -rafterLen)
    sub.add(purlin)

    // 连檐：固定椽头的通长木条
    const lianyan = BOX(side.len + 0.28, 0.09, 0.085, P.paint)
    lianyan.position.set(0, -0.06, -0.02)
    sub.add(lianyan)

    // 望板：椽子上的薄板，使屋面有厚度
    const board = BOX(side.len + 0.2, 0.028, rafterLen, P.wood)
    board.position.set(0, -0.04 - slope * rafterLen / 2, -rafterLen / 2)
    board.rotation.x = Math.atan(slope)
    sub.add(board)

    g.add(sub)
  }

  return g
}

// ---------------------------------------------------------------- 梁架节点
/** 梁头：伸出柱外并做卷杀斜面的梁端 */
export function createBeamWithHead(len: number, h: number, d: number, P: JointPalette, head = 0.3): THREE.Group {
  const g = new THREE.Group()
  const body = BOX(len, h, d, P.wood)
  g.add(body)
  for (const sx of [-1, 1]) {
    const end = BOX(head, h * 0.84, d * 0.92, P.paint)
    end.position.set(sx * (len / 2 + head / 2), -h * 0.04, 0)
    end.rotation.z = sx * 0.2
    g.add(end)
  }
  return g
}

/** 驼峰：梁上承托上层檩的垫木 */
export function createCamelHump(h: number, w: number, P: JointPalette): THREE.Group {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0)
  s.quadraticCurveTo(-w * 0.32, h * 0.82, 0, h)
  s.quadraticCurveTo(w * 0.32, h * 0.82, w / 2, 0)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 8 })
  geo.translate(0, 0, -0.07)
  g.add(M(geo, P.paint))
  return g
}

/** 蜀柱：上下梁之间的短柱，带柱脚榫 */
export function createShortColumn(h: number, r: number, P: JointPalette): THREE.Group {
  const g = new THREE.Group()
  g.add(CYL(r * 0.9, r, h, 8, P.wood))
  const foot = BOX(r * 2.4, 0.07, r * 2.4, P.paint)
  foot.position.y = 0.035
  g.add(foot)
  const cap = BOX(r * 2.2, 0.08, r * 2.2, P.paint)
  cap.position.y = h
  g.add(cap)
  return g
}

// ---------------------------------------------------------------- 石作节点
/** 石栏杆：地栿 + 望柱 + 透雕栏板 + 扶手，节点互相咬合 */
export function createStoneBalustrade(
  length: number, P: JointPalette, opts: { posts?: number; axis?: 'x' | 'z' } = {},
): THREE.Group {
  const g = new THREE.Group()
  const n = opts.posts ?? Math.max(3, Math.floor(length / 1.1))
  const h = 0.52

  // 地栿：压在台基上的通长石条
  const sill = BOX(length + 0.1, 0.08, 0.24, P.stone)
  sill.position.y = 0.04
  g.add(sill)

  // 望柱：柱身 + 柱头
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = -length / 2 + t * length
    const shaft = BOX(0.13, h, 0.15, P.stone)
    shaft.position.set(x, h / 2 + 0.06, 0)
    g.add(shaft)
    const cap = M(new THREE.CylinderGeometry(0.105, 0.08, 0.1, 8), P.stone)
    cap.position.set(x, h + 0.11, 0)
    g.add(cap)
    const bulb = M(new THREE.SphereGeometry(0.075, 10, 7), P.stone)
    bulb.position.set(x, h + 0.19, 0)
    g.add(bulb)
  }

  // 栏板：望柱之间的透雕板，上下榫入地栿与扶手
  for (let i = 0; i < n; i++) {
    const cx = -length / 2 + ((i + 0.5) / n) * length
    const pw = length / n - 0.16
    const frame = new THREE.Shape()
    frame.moveTo(-pw / 2, 0)
    frame.lineTo(pw / 2, 0)
    frame.lineTo(pw / 2, h * 0.88)
    frame.lineTo(-pw / 2, h * 0.88)
    frame.closePath()
    const hole = new THREE.Path()
    hole.moveTo(-pw * 0.36, h * 0.18)
    hole.lineTo(-pw * 0.36, h * 0.68)
    hole.quadraticCurveTo(0, h * 0.82, pw * 0.36, h * 0.68)
    hole.lineTo(pw * 0.36, h * 0.18)
    hole.quadraticCurveTo(0, h * 0.28, -pw * 0.36, h * 0.18)
    frame.holes.push(hole)
    const geo = new THREE.ExtrudeGeometry(frame, { depth: 0.055, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 6 })
    geo.translate(0, 0, -0.027)
    const panel = M(geo, P.stone)
    panel.position.set(cx, 0.07, 0)
    g.add(panel)
  }

  // 扶手：通长压顶，落在望柱头上
  const rail = BOX(length + 0.18, 0.09, 0.2, P.stone)
  rail.position.y = h + 0.06
  g.add(rail)

  if (opts.axis === 'z') g.rotation.y = Math.PI / 2
  return g
}

/** 楔形拱石：单块环扇石，带倒角 */
function voussoirGeometry(innerR: number, outerR: number, angle: number, depth: number): THREE.BufferGeometry {
  const a0 = -angle / 2, a1 = angle / 2
  const s = new THREE.Shape()
  s.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR)
  s.lineTo(Math.cos(a0) * outerR, Math.sin(a0) * outerR)
  s.absarc(0, 0, outerR, a0, a1, false)
  s.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR)
  s.absarc(0, 0, innerR, a1, a0, true)
  const geo = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012,
    bevelSegments: 1, curveSegments: 5,
  })
  geo.translate(0, 0, -depth / 2)
  return geo
}

/**
 * 楔形拱券：逐块拱石砌成半圆，上接拱背填料。
 * 取代原来"悬空的圆环"，拱券真正成为承重结构。
 */
export function createVoussoirArch(opts: {
  radius: number
  thickness: number
  depth: number
  count: number
  springY: number
  centerX?: number
  P: JointPalette
  /** 是否生成拱背填料 */
  fill?: boolean
  /** 填料顶标高（相对 springY） */
  fillTop?: number
  /** 填料上的敞肩小拱洞 */
  spandrelHoles?: { x: number; y: number; r: number }[]
}): THREE.Group {
  const g = new THREE.Group()
  const { radius: R, thickness: t, depth, count, springY, P } = opts
  const cx = opts.centerX ?? 0
  const gap = Math.PI / count * 0.94
  const geo = voussoirGeometry(R, R + t, gap, depth)
  for (let i = 0; i < count; i++) {
    const a = Math.PI - ((i + 0.5) / count) * Math.PI
    const stone = M(geo, P.stone)
    stone.position.set(cx, springY, 0)
    stone.rotation.z = a
    g.add(stone)
  }

  if (opts.fill !== false) {
    // 拱背填料：拱券外缘至桥面的石体，并为敞肩拱留出空洞
    const fill = new THREE.Shape()
    const yTop = opts.fillTop ?? (R + t + 0.6)
    fill.moveTo(-(R + t), 0)
    fill.lineTo(-(R + t), yTop)
    fill.lineTo(R + t, yTop)
    fill.lineTo(R + t, 0)
    fill.absarc(0, 0, R + t, 0, Math.PI, false)
    fill.closePath()
    for (const h of opts.spandrelHoles ?? []) {
      const hole = new THREE.Path()
      hole.moveTo(h.x - h.r, h.y)
      hole.absarc(h.x, h.y, h.r, Math.PI, 0, true)
      hole.lineTo(h.x - h.r, h.y)
      fill.holes.push(hole)
    }
    const fillGeo = new THREE.ExtrudeGeometry(fill, { depth: depth * 0.98, bevelEnabled: false, curveSegments: 24 })
    fillGeo.translate(0, 0, -depth * 0.49)
    const fillMesh = M(fillGeo, P.stone)
    fillMesh.position.set(cx, springY, 0)
    g.add(fillMesh)
  }

  return g
}

/** 楼阁平坐：悬挑梁 + 铺板 + 勾栏，把两层楼连成整体 */
export function createBalconyDeck(
  width: number, depth: number, y: number, P: JointPalette, opts: { brackets?: boolean } = {},
): THREE.Group {
  const g = new THREE.Group()
  g.position.y = y

  // 悬挑梁：从柱列向外伸出，承托平坐
  for (const z of [-depth / 2, depth / 2]) {
    for (let i = 0; i <= 6; i++) {
      const x = -width / 2 + (i / 6) * width
      const beam = BOX(0.13, 0.16, 0.82, P.wood)
      beam.position.set(x, -0.12, z + Math.sign(z) * 0.3)
      g.add(beam)
    }
  }
  for (const x of [-width / 2, width / 2]) {
    for (let i = 1; i < 5; i++) {
      const z = -depth / 2 + (i / 5) * depth
      const beam = BOX(0.82, 0.16, 0.13, P.wood)
      beam.position.set(x + Math.sign(x) * 0.3, -0.12, z)
      g.add(beam)
    }
  }

  // 铺板
  const deck = BOX(width + 1.3, 0.1, depth + 1.3, P.wood)
  deck.position.y = -0.02
  g.add(deck)

  // 平坐斗拱
  if (opts.brackets !== false) {
    for (const z of [-depth / 2 - 0.45, depth / 2 + 0.45]) {
      for (let i = 0; i <= 5; i++) {
        const x = -width / 2 + (i / 5) * width
        const d = createDou(0.24, 0.16, P.wood, P.paint)
        d.position.set(x, 0.04, z)
        g.add(d)
      }
    }
  }

  // 勾栏：低矮石栏
  const railZ = depth / 2 + 0.62
  const rail = BOX(width + 1.1, 0.07, 0.12, P.paint)
  rail.position.set(0, 0.46, railZ)
  g.add(rail)
  for (let i = 0; i <= 8; i++) {
    const x = -(width + 1.1) / 2 + (i / 8) * (width + 1.1)
    const post = BOX(0.075, 0.44, 0.09, P.wood)
    post.position.set(x, 0.26, railZ)
    g.add(post)
  }

  return g
}
