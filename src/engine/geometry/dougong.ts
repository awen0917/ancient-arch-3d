import * as THREE from 'three'
import { createArchBracket } from './details'

export interface DougongStyle {
  wood: THREE.Material
  paint?: THREE.Material
  gold?: THREE.Material
  scale?: number
  layers?: number
  /** 昂的数量，唐构雄大可设 2，清式可设 1 */
  arms?: number
}

const box = (w: number, h: number, d: number, mat: THREE.Material) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)

/** 单朵斗拱：栌斗 → 拱 → 升 → 昂，层层出跳 */
export function createDougong(style: DougongStyle): THREE.Group {
  const s = style.scale ?? 1
  const layers = style.layers ?? 3
  const g = new THREE.Group()
  const wood = style.wood
  const paint = style.paint ?? wood
  const gold = style.gold ?? wood

  // 栌斗
  const lu = box(0.62 * s, 0.34 * s, 0.62 * s, wood)
  lu.position.y = 0.17 * s
  lu.castShadow = true
  g.add(lu)

  for (let i = 0; i < layers; i++) {
    const k = 1 - i * 0.16
    const y = (0.34 + i * 0.34) * s
    const out = i * 0.16 * s

    // 横拱：两端卷杀的弓形木
    const gong = createArchBracket(1.5 * k * s, 0.15 * s, 0.18 * s, i === 0 ? paint : wood)
    gong.position.set(0, y, out)
    g.add(gong)

    // 两端升斗
    for (const sx of [-1, 1]) {
      const sd = box(0.26 * s, 0.18 * s, 0.28 * s, wood)
      sd.position.set(sx * 0.66 * k * s, y + 0.16 * s, out)
      g.add(sd)
    }

    // 昂：斜向伸出的杠杆
    if (i < (style.arms ?? 1)) {
      const ang = box(0.18 * s, 0.12 * s, 0.95 * s, gold)
      ang.position.set(0, y + 0.1 * s, out + 0.4 * s)
      ang.rotation.x = -0.28
      ang.castShadow = true
      g.add(ang)
    }
  }

  // 最上层承檐枋
  const topY = (0.34 + layers * 0.34) * s
  const fang = box(1.8 * s, 0.13 * s, 0.26 * s, paint)
  fang.position.set(0, topY, (layers - 1) * 0.16 * s)
  g.add(fang)

  return g
}

/** 沿檐口排布一圈斗拱 */
export function createDougongRow(
  length: number, depth: number, y: number,
  spacing: number, style: DougongStyle,
): THREE.Group {
  const group = new THREE.Group()
  const proto = createDougong(style)
  const nx = Math.max(2, Math.floor(length / spacing))
  const nz = Math.max(2, Math.floor(depth / spacing))

  for (let i = 0; i <= nx; i++) {
    const x = -length / 2 + (i / nx) * length
    for (const z of [-depth / 2, depth / 2]) {
      const d = proto.clone(true)
      d.position.set(x, y, z)
      d.rotation.y = z > 0 ? 0 : Math.PI
      group.add(d)
    }
  }
  for (let i = 1; i < nz; i++) {
    const z = -depth / 2 + (i / nz) * depth
    for (const x of [-length / 2, length / 2]) {
      const d = proto.clone(true)
      d.position.set(x, y, z)
      d.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2
      group.add(d)
    }
  }
  return group
}
