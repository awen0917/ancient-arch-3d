import * as THREE from 'three'
import type { RoofType } from './roof'
import { createChiwenShape } from './details'

export interface OrnamentOptions {
  type: RoofType
  width: number
  depth: number
  eaveY: number
  ridgeY: number
  ridgeRatio?: number
  main: THREE.Material
  accent: THREE.Material
  beasts?: number
  /** 鸱吻尺寸倍率 */
  chiwen?: number
}

function tubeBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a)
  const len = dir.length()
  const geo = new THREE.CylinderGeometry(r * 0.75, r, len, 6)
  const m = new THREE.Mesh(geo, mat)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  m.castShadow = true
  return m
}

/** 鸱吻：正脊两端的鱼龙形兽头（挤出剪影） */
function createChiwen(mat: THREE.Material, scale: number): THREE.Group {
  return createChiwenShape(mat, scale * 0.95)
}

/** 脊兽：一列小兽，立于垂脊近檐处 */
function createBeastChain(from: THREE.Vector3, to: THREE.Vector3, count: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < count; i++) {
    const t = 0.58 + (i / Math.max(1, count - 1)) * 0.36
    const p = from.clone().lerp(to, t)
    const s = 0.13 - i * 0.006
    const body = new THREE.Mesh(new THREE.ConeGeometry(s * 0.7, s * 2.2, 5), mat)
    body.position.copy(p)
    body.position.y += s * 1.1
    g.add(body)
    const head = new THREE.Mesh(new THREE.SphereGeometry(s * 0.62, 6, 4), mat)
    head.position.copy(body.position)
    head.position.y += s * 1.0
    g.add(head)
  }
  return g
}

/** 宝顶：攒尖顶的收束 */
export function createFinial(mat: THREE.Material, gold: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.36 * scale, 0.22 * scale, 12), gold)
  g.add(base)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 14, 10), gold)
  bulb.position.y = 0.3 * scale
  g.add(bulb)
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.13 * scale, 0.8 * scale, 10), gold)
  spire.position.y = 0.85 * scale
  g.add(spire)
  return g
}

/** 生成正脊、垂脊、鸱吻、脊兽 */
export function createRidgeOrnaments(o: OrnamentOptions): THREE.Group {
  const g = new THREE.Group()
  const w = o.width / 2, d = o.depth / 2
  const ratio = o.ridgeRatio ?? (o.type === 'hip' ? 0.42 : 0.56)
  const rh = w * ratio
  const beastCount = o.beasts ?? 5

  if (o.type === 'conical' || o.type === 'pyramidal') {
    const finial = createFinial(o.accent, o.main, o.type === 'conical' ? 1.1 : 0.8)
    finial.position.y = o.ridgeY
    g.add(finial)
    // 放射状垂脊
    const n = o.type === 'conical' ? 8 : 8
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const top = new THREE.Vector3(0, o.ridgeY - 0.05, 0)
      const end = new THREE.Vector3(Math.cos(a) * w, o.eaveY + 0.06, Math.sin(a) * d)
      g.add(tubeBetween(top, end, 0.055, o.main))
    }
    return g
  }

  // 盔顶：四条戗脊自檐角向宝顶收束，弧线沿盔体曲面
  if (o.type === 'helmet') {
    const finial = createFinial(o.accent, o.main, 0.9)
    finial.position.y = o.ridgeY + 0.15
    g.add(finial)
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k / 4) * Math.PI * 2
      // 分段脊：从檐角沿盔体收拢到宝顶
      let prev = new THREE.Vector3(Math.cos(a) * w, o.eaveY + 0.06, Math.sin(a) * d)
      const steps = 5
      for (let s = 1; s <= steps; s++) {
        const t = s / steps
        const shrink = 0.55 + 0.45 * Math.pow(t, 1.1) > 0 ? Math.pow(1 - t, 1.35) : 0
        const rw = w * shrink * (0.55 + 0.45 * Math.pow(t, 1.1))
        const y = o.eaveY + (o.ridgeY - o.eaveY) * Math.pow(t, 1.6)
        const cur = new THREE.Vector3(Math.cos(a) * rw, y + 0.05, Math.sin(a) * rw)
        g.add(tubeBetween(prev, cur, 0.06, o.main))
        prev = cur
      }
    }
    return g
  }

  if (o.type === 'barrel' || o.type === 'gable') {
    // 卷棚无正脊；悬山/硬山只做正脊
    if (o.type === 'gable') {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.3, 0.17, 0.26), o.main)
      ridge.position.y = o.ridgeY + 0.06
      g.add(ridge)
    }
    return g
  }

  // 正脊
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(rh * 2 + 0.3, 0.2, 0.3), o.main)
  ridge.position.y = o.ridgeY + 0.06
  ridge.castShadow = true
  g.add(ridge)
  // 正脊顶部的筒瓦：半圆截面，比方棱更接近真实屋脊
  const ridgeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, rh * 2 + 0.5, 12, 1, false, 0, Math.PI),
    o.accent,
  )
  ridgeTop.rotation.z = Math.PI / 2
  ridgeTop.rotation.y = Math.PI / 2
  ridgeTop.position.y = o.ridgeY + 0.16
  ridgeTop.castShadow = true
  g.add(ridgeTop)

  // 鸱吻
  const cs = o.chiwen ?? 1
  for (const sx of [-1, 1]) {
    const cw = createChiwen(o.main, cs)
    cw.position.set(sx * (rh + 0.1), o.ridgeY + 0.05, 0)
    cw.rotation.y = sx > 0 ? 0 : Math.PI
    g.add(cw)
  }

  // 四条垂脊 / 戗脊
  const corners = [
    new THREE.Vector3(-w, o.eaveY + 0.12, d),
    new THREE.Vector3(w, o.eaveY + 0.12, d),
    new THREE.Vector3(w, o.eaveY + 0.12, -d),
    new THREE.Vector3(-w, o.eaveY + 0.12, -d),
  ]
  const ridgeEnds = [
    new THREE.Vector3(-rh, o.ridgeY, 0),
    new THREE.Vector3(rh, o.ridgeY, 0),
    new THREE.Vector3(rh, o.ridgeY, 0),
    new THREE.Vector3(-rh, o.ridgeY, 0),
  ]
  corners.forEach((c, i) => {
    g.add(tubeBetween(ridgeEnds[i], c, 0.075, o.main))
    if (beastCount > 0) g.add(createBeastChain(ridgeEnds[i], c, beastCount, o.accent))
  })

  return g
}

/** 柱础：柱脚石鼓 */
export function createColumnBase(mat: THREE.Material, radius = 0.22): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.25, radius * 1.4, 0.16, 12), mat)
  m.position.y = 0.08
  return m
}

/** 檐口瓦当：一排实体圆瓦头，给屋面末端真实的收边 */
export function createEaveTiles(o: OrnamentOptions, mat: THREE.Material): THREE.InstancedMesh {
  const w = o.width / 2, d = o.depth / 2
  const spots: { x: number; z: number; rx: number; ry: number; rz: number }[] = []
  const y = o.eaveY + 0.055

  if (o.type === 'conical' || o.type === 'pyramidal' || o.type === 'helmet') {
    const n = Math.max(28, Math.floor(w * 14))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      spots.push({ x: Math.cos(a) * w, z: Math.sin(a) * d, rx: 0, ry: -a, rz: Math.PI / 2 })
    }
  } else {
    const nx = Math.max(6, Math.floor(w * 2.1))
    const nz = Math.max(4, Math.floor(d * 2.1))
    for (let i = 0; i <= nx; i++) {
      const x = -w + (i / nx) * 2 * w
      spots.push({ x, z: d, rx: Math.PI / 2, ry: 0, rz: 0 })
      spots.push({ x, z: -d, rx: -Math.PI / 2, ry: 0, rz: 0 })
    }
    for (let i = 1; i < nz; i++) {
      const z = -d + (i / nz) * 2 * d
      spots.push({ x: w, z, rx: 0, ry: 0, rz: -Math.PI / 2 })
      spots.push({ x: -w, z, rx: 0, ry: 0, rz: Math.PI / 2 })
    }
  }

  const geo = new THREE.CylinderGeometry(0.062, 0.052, 0.055, 10)
  const inst = new THREE.InstancedMesh(geo, mat, spots.length)
  inst.name = 'eave-tiles'
  const dummy = new THREE.Object3D()
  spots.forEach((s, i) => {
    dummy.position.set(s.x, y, s.z)
    dummy.rotation.set(s.rx, s.ry, s.rz)
    dummy.updateMatrix()
    inst.setMatrixAt(i, dummy.matrix)
  })
  inst.instanceMatrix.needsUpdate = true
  inst.castShadow = true
  return inst
}
